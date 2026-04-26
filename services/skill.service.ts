import { runQuery } from "@/lib/neo4j";
import { runUserQuery, executeUserWrite } from "@/lib/db";
import type { GraphEdge, GraphNode, GraphPayload, SubSkillNode } from "@/types/domain";
import { dedupeBy } from "@/utils/normalize";

interface TaxonomySkill {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  demandScore: number;
  trendScore: number;
  aliases: string[];
  learningWeeks: number;
}

function createEdge(source: string, target: string, kind: GraphEdge["kind"], weight?: number): GraphEdge {
  return {
    id: `${kind}:${source}:${target}`,
    source,
    target,
    kind,
    weight
  };
}

function calculateDensity(nodes: GraphNode[], edges: GraphEdge[]) {
  if (nodes.length < 2) {
    return 0;
  }

  const totalPossible = (nodes.length * (nodes.length - 1)) / 2;
  return Number(((edges.length / totalPossible) * 100).toFixed(1));
}

export async function getSkillTaxonomy(): Promise<TaxonomySkill[]> {
  return runQuery<TaxonomySkill>(
    `
      MATCH (s:Skill)
      RETURN
        s.id AS id,
        s.name AS name,
        s.slug AS slug,
        s.category AS category,
        s.description AS description,
        coalesce(s.demandScore, 0) AS demandScore,
        coalesce(s.trendScore, 0) AS trendScore,
        coalesce(s.aliases, []) AS aliases,
        coalesce(s.learningWeeks, 4) AS learningWeeks
      ORDER BY s.demandScore DESC, s.name ASC
    `
  );
}

export async function searchSkills(query: string) {
  return runQuery<TaxonomySkill>(
    `
      MATCH (s:Skill)
      WHERE toLower(s.name) CONTAINS toLower($query)
         OR any(alias IN coalesce(s.aliases, []) WHERE toLower(alias) CONTAINS toLower($query))
      RETURN
        s.id AS id,
        s.name AS name,
        s.slug AS slug,
        s.category AS category,
        s.description AS description,
        coalesce(s.demandScore, 0) AS demandScore,
        coalesce(s.trendScore, 0) AS trendScore,
        coalesce(s.aliases, []) AS aliases,
        coalesce(s.learningWeeks, 4) AS learningWeeks
      ORDER BY s.demandScore DESC
      LIMIT 12
    `,
    { query }
  );
}

export async function getSubSkillsForSkill(userId: string, skillId: string): Promise<SubSkillNode[]> {
  const rows = await runUserQuery<{
    id: string;
    name: string;
    slug: string;
    description: string;
    taskCount: number;
    completedTaskCount: number;
  }>(
    userId,
    `
    MATCH (s:Skill {id: $skillId})-[:HAS_SUBSKILL]->(ss:SubSkill)
    OPTIONAL MATCH (ss)-[:HAS_TASK]->(t:Task)
    OPTIONAL MATCH (:User {id: $userId})-[:COMPLETED]->(t)
    RETURN
      ss.id AS id,
      ss.name AS name,
      coalesce(ss.slug, ss.id) AS slug,
      coalesce(ss.description, '') AS description,
      count(DISTINCT t) AS taskCount,
      count(DISTINCT t) AS completedTaskCount
    `,
    { skillId }
  );

  return rows.map(r => ({ ...r, parentSkillId: skillId }));
}

export async function getKnowledgeGraph(userId: string, focusSkillId?: string): Promise<GraphPayload> {
  const [userRows, ownedRows, roleRows, relationRows, taskRows, subSkillRows] = await Promise.all([
    runUserQuery<{ user: GraphNode }>(
      userId,
      `
        MATCH (u:User {id: $userId})
        RETURN {
          id: u.id,
          kind: 'user',
          label: u.name,
          subtitle: u.role,
          description: u.tagline,
          status: 'target'
        } AS user
      `,
      {}
    ),
    runUserQuery<{
      skill: GraphNode;
      proficiency: number;
    }>(
      userId,
      `
        MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s:Skill)
        
        // Dynamic Leveling Logic: count completed vs total tasks in the skill path
        OPTIONAL MATCH (s)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
        WITH u, s, hs, count(DISTINCT t) AS totalTasks
        OPTIONAL MATCH (u)-[:COMPLETED]->(completedTask:Task)<-[:HAS_TASK]-(:LearningPath)<-[:HAS_PATH]-(s)
        WITH s, hs, totalTasks, count(DISTINCT completedTask) AS completedTasks
        
        WITH s, hs, totalTasks, completedTasks,
             CASE 
               WHEN totalTasks = 0 THEN 0.0
               ELSE toFloat(completedTasks) / toFloat(totalTasks)
             END AS progress
        
        RETURN
          {
            id: s.id,
            kind: 'skill',
            label: s.name,
            subtitle: s.category,
            description: s.description,
            score: round(progress * 100, 1),
            confidence: round(coalesce(hs.confidence, 0.8) * 100, 1),
            demandScore: s.demandScore,
            group: s.category,
            status: 'known',
            skillLevel: CASE
              WHEN progress < 0.3 THEN 'Beginner'
              WHEN progress < 0.7 THEN 'Intermediate'
              ELSE 'Advanced'
            END
          } AS skill,
          progress AS proficiency
        ORDER BY proficiency DESC
      `,
      {}
    ),
    runUserQuery<{
      roleId: string;
      roleName: string;
      roleDescription: string;
      roleGrowth: number;
      skillId: string;
      skillName: string;
      category: string;
      description: string;
      demandScore: number;
      weight: number;
      ownedMatches: number;
    }>(
      userId,
      `
        MATCH (u:User {id: $userId})-[:INTERESTED_IN]->(role:JobRole)-[req:REQUIRES]->(s:Skill)
        OPTIONAL MATCH (u)-[hs:HAS_SKILL]->(s)
        RETURN
          role.id AS roleId,
          role.name AS roleName,
          role.description AS roleDescription,
          role.salaryGrowth AS roleGrowth,
          s.id AS skillId,
          s.name AS skillName,
          s.category AS category,
          s.description AS description,
          coalesce(s.demandScore, 0) AS demandScore,
          coalesce(req.weight, 0.5) AS weight,
          count(hs) AS ownedMatches
      `,
      {}
    ),
    runUserQuery<{
      sourceId: string;
      sourceName: string;
      sourceCategory: string;
      targetId: string;
      targetName: string;
      targetCategory: string;
      targetDescription: string;
      targetDemand: number;
      weight: number;
    }>(
      userId,
      focusSkillId
        ? `
          MATCH (focus:Skill {id: $focusSkillId})-[rel:RELATED_TO]-(neighbor:Skill)
          RETURN
            focus.id AS sourceId,
            focus.name AS sourceName,
            focus.category AS sourceCategory,
            neighbor.id AS targetId,
            neighbor.name AS targetName,
            neighbor.category AS targetCategory,
            neighbor.description AS targetDescription,
            coalesce(neighbor.demandScore, 0) AS targetDemand,
            coalesce(rel.weight, 0.5) AS weight
          ORDER BY rel.weight DESC, neighbor.demandScore DESC
          LIMIT 24
        `
        : `
          MATCH (u:User {id: $userId})-[:HAS_SKILL]->(owned:Skill)-[rel:RELATED_TO]-(neighbor:Skill)
          RETURN
            owned.id AS sourceId,
            owned.name AS sourceName,
            owned.category AS sourceCategory,
            neighbor.id AS targetId,
            neighbor.name AS targetName,
            neighbor.category AS targetCategory,
            neighbor.description AS targetDescription,
            coalesce(neighbor.demandScore, 0) AS targetDemand,
            coalesce(rel.weight, 0.5) AS weight
          ORDER BY rel.weight DESC, neighbor.demandScore DESC
          LIMIT 42
        `,
      { focusSkillId }
    ),
    focusSkillId
      ? runUserQuery<{ parentId: string; node: GraphNode }>(
          userId,
          `
            MATCH (s:Skill {id: $focusSkillId})-[:HAS_PATH]->(lp:LearningPath)-[:HAS_TASK]->(t:Task)
            OPTIONAL MATCH (u:User {id: $userId})-[r:COMPLETED]->(t)
            OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
            OPTIONAL MATCH (u)-[unlock:UNLOCKED]->(t)
            RETURN
              s.id AS parentId,
              {
                id: t.id,
                kind: 'task',
                label: t.title,
                subtitle: 'Task',
                description: coalesce(t.description, ''),
                priority: coalesce(t.priority, 'medium'),
                status: CASE
                  WHEN r IS NOT NULL THEN 'completed'
                  WHEN ip IS NOT NULL THEN 'in_progress'
                  WHEN unlock IS NOT NULL OR NOT exists { (t)-[:DEPENDS_ON]->() } THEN 'active'
                  ELSE 'locked'
                END
              } AS node
          `,
          { focusSkillId }
        )
      : Promise.resolve([]),
    // SubSkill layer (always loaded when focus skill set)
    focusSkillId
      ? runUserQuery<{ skillId: string; node: GraphNode }>(
          userId,
          `
            MATCH (s:Skill {id: $focusSkillId})-[:HAS_SUBSKILL]->(ss:SubSkill)
            RETURN
              s.id AS skillId,
              {
                id: ss.id,
                kind: 'subSkill',
                label: ss.name,
                subtitle: 'SubSkill',
                description: coalesce(ss.description, ''),
                status: 'active'
              } AS node
          `,
          { focusSkillId }
        )
      : Promise.resolve([])
  ]);

  const userNode = userRows[0]?.user;
  const nodeMap = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const knownIds = new Set<string>();

  if (userNode) {
    nodeMap.set(userNode.id, userNode);
  }

  for (const row of ownedRows) {
    nodeMap.set(row.skill.id, row.skill);
    knownIds.add(row.skill.id);

    if (userNode) {
      edges.push(createEdge(userNode.id, row.skill.id, "HAS_SKILL", row.proficiency));
    }
  }

  for (const row of roleRows) {
    if (!nodeMap.has(row.roleId)) {
      nodeMap.set(row.roleId, {
        id: row.roleId,
        kind: "jobRole",
        label: row.roleName,
        subtitle: `+${row.roleGrowth}% salary`,
        description: row.roleDescription,
        status: "target"
      });

      if (userNode) {
        edges.push(createEdge(userNode.id, row.roleId, "INTERESTED_IN", row.roleGrowth));
      }
    }

    const owned = row.ownedMatches > 0;

    if (!nodeMap.has(row.skillId)) {
      nodeMap.set(row.skillId, {
        id: row.skillId,
        kind: "skill",
        label: row.skillName,
        subtitle: row.category,
        description: row.description,
        demandScore: row.demandScore,
        status: owned ? "known" : "missing",
        group: row.category
      });
    } else if (!owned) {
      nodeMap.set(row.skillId, {
        ...nodeMap.get(row.skillId)!,
        status: "missing"
      });
    }

    edges.push(createEdge(row.roleId, row.skillId, "REQUIRES", row.weight));
  }

  for (const row of relationRows) {
    if (!nodeMap.has(row.targetId)) {
      nodeMap.set(row.targetId, {
        id: row.targetId,
        kind: "skill",
        label: row.targetName,
        subtitle: row.targetCategory,
        description: row.targetDescription,
        demandScore: row.targetDemand,
        status: knownIds.has(row.targetId) ? "known" : "recommended",
        group: row.targetCategory
      });
    }

    if (!nodeMap.has(row.sourceId)) {
      nodeMap.set(row.sourceId, {
        id: row.sourceId,
        kind: "skill",
        label: row.sourceName,
        subtitle: row.sourceCategory,
        group: row.sourceCategory,
        status: knownIds.has(row.sourceId) ? "known" : "recommended"
      });
    }

    edges.push(createEdge(row.sourceId, row.targetId, "RELATED_TO", row.weight));
  }

  // SubSkill nodes
  for (const row of subSkillRows ?? []) {
    if (!nodeMap.has(row.node.id)) {
      nodeMap.set(row.node.id, row.node);
    }
    edges.push(createEdge(row.skillId, row.node.id, "HAS_SUBSKILL", 0.6));
  }

  // Task nodes
  for (const row of taskRows ?? []) {
    if (!nodeMap.has(row.node.id)) {
      nodeMap.set(row.node.id, row.node);
    }
    edges.push(createEdge(row.parentId, row.node.id, "HAS_TASK", 0.8));
  }

  const nodes = Array.from(nodeMap.values());
  const uniqueEdges = dedupeBy(edges, (edge) => edge.id);

  return {
    nodes,
    edges: uniqueEdges,
    focusNodeId: focusSkillId ?? ownedRows[0]?.skill.id,
    totals: {
      connectedSkills: nodes.filter((node) => node.kind === "skill" && node.status === "known").length,
      graphDensity: calculateDensity(nodes, uniqueEdges),
      missingSkills: nodes.filter((node) => node.kind === "skill" && node.status === "missing").length
    }
  };
}

export async function getClusterContext(skillId: string, userId: string) {
  const contextRows = await runUserQuery<{
    id: string;
    name: string;
    description: string;
    demandScore: number;
    trendScore: number;
    proficiency: number;
    connections: string[];
  }>(
    userId,
    `
      MATCH (s:Skill {id: $skillId})
      OPTIONAL MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s)
      OPTIONAL MATCH (s)-[:RELATED_TO]-(related:Skill)
      RETURN
        s.id AS id,
        s.name AS name,
        s.description AS description,
        coalesce(s.demandScore, 0) AS demandScore,
        coalesce(s.trendScore, 0) AS trendScore,
        round(coalesce(hs.proficiency, 0) * 100, 1) AS proficiency,
        collect(DISTINCT related.name)[..5] AS connections
    `,
    { skillId }
  );

  const context = contextRows[0];

  return {
    ...context,
    marketRelevance: context?.demandScore ?? 0,
    connectionDensity: Math.min(100, (context?.connections?.length ?? 0) * 18 + 24)
  };
}

export async function getHeatmap(userId: string) {
  return runUserQuery<{
    skillId: string;
    skillName: string;
    demandScore: number;
    proficiency: number;
  }>(
    userId,
    `
      MATCH (:User {id: $userId})-[:INTERESTED_IN]->(:JobRole)-[:REQUIRES]->(s:Skill)
      OPTIONAL MATCH (:User {id: $userId})-[hs:HAS_SKILL]->(s)
      RETURN DISTINCT
        s.id AS skillId,
        s.name AS skillName,
        coalesce(s.demandScore, 0) AS demandScore,
        round(coalesce(hs.proficiency, 0) * 100, 1) AS proficiency
      ORDER BY demandScore DESC, proficiency ASC
      LIMIT 8
    `,
    {}
  );
}

export async function getAllSkills() {
  return runQuery<TaxonomySkill>(
    `
      MATCH (s:Skill)
      RETURN s.id AS id, s.name AS name, s.slug AS slug, s.category AS category,
             s.description AS description, s.demandScore AS demandScore,
             s.trendScore AS trendScore, s.aliases AS aliases, s.learningWeeks AS learningWeeks
      ORDER BY s.demandScore DESC
    `
  );
}

export async function addUserSkill(
  userId: string,
  skillId: string,
  proficiency: number
) {
  await executeUserWrite(userId,
    `
      MATCH (u:User {id: $userId})
      MATCH (s:Skill {id: $skillId})
      MERGE (u)-[hs:HAS_SKILL]->(s)
      SET hs.proficiency = $proficiency,
          hs.confidence = 1.0,
          hs.source = 'user-selection',
          hs.updatedAt = datetime()
    `,
    { skillId, proficiency: Math.min(1, Math.max(0, proficiency)) }
  );
}

export async function removeUserSkill(userId: string, skillId: string) {
  await executeUserWrite(userId,
    `
      MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s:Skill {id: $skillId})
      DELETE hs
    `,
    { skillId }
  );
}

export async function updateSkillProficiency(
  userId: string,
  skillId: string,
  proficiency: number
) {
  await executeUserWrite(userId,
    `
      MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s:Skill {id: $skillId})
      SET hs.proficiency = $proficiency, hs.updatedAt = datetime()
    `,
    { skillId, proficiency: Math.min(1, Math.max(0, proficiency)) }
  );
}

export async function getUserSkills(userId: string) {
  return runUserQuery<{
    skillId: string; name: string; category: string;
    demandScore: number; proficiency: number; source: string;
  }>(
    userId,
    `
      MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s:Skill)
      RETURN s.id AS skillId, s.name AS name, s.category AS category,
             coalesce(s.demandScore, 0) AS demandScore,
             coalesce(hs.proficiency, 0.5) AS proficiency,
             coalesce(hs.source, 'user') AS source
      ORDER BY hs.proficiency DESC, s.demandScore DESC
    `
  );
}
