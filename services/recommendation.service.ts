import { runUserQuery } from "@/lib/db";
import type {
  AnalyticsSnapshot,
  CareerPathScenario,
  CareerPathStep,
  Recommendation,
  SkillGapCategory,
  SkillGapResult
} from "@/types/domain";
import { average, clamp, sentenceCase, toPercent } from "@/utils/normalize";

/**
 * ALL queries in this service are now user-scoped via runUserQuery.
 * No direct runQuery calls — prevents data leakage between users.
 */

async function resolveTargetRole(userId: string, explicitRoleId?: string) {
  if (explicitRoleId) {
    return explicitRoleId;
  }

  const settingsRole = await runUserQuery<{ roleId: string }>(
    userId,
    `
      MATCH (settings:UserSettings {userId: $userId})
      RETURN settings.targetRole AS roleId
      LIMIT 1
    `
  );

  if (settingsRole[0]?.roleId) {
    return settingsRole[0].roleId;
  }

  const preferred = await runUserQuery<{ roleId: string }>(
    userId,
    `
      MATCH (:User {id: $userId})-[:INTERESTED_IN]->(role:JobRole)
      RETURN role.id AS roleId
      ORDER BY role.marketPercentile DESC
      LIMIT 1
    `
  );

  return preferred[0]?.roleId ?? process.env.DEFAULT_TARGET_ROLE ?? "senior-ai-engineer";
}

async function getShortestBridgePath(userId: string, skillId: string) {
  const pathRows = await runUserQuery<{ nodes: string[] }>(
    userId,
    `
      MATCH (u:User {id: $userId})-[:HAS_SKILL]->(owned:Skill)
      MATCH (missing:Skill {id: $skillId})
      WHERE owned.id <> missing.id
      WITH owned, missing
      MATCH path = shortestPath((owned)-[:RELATED_TO*1..4]-(missing))
      RETURN [node IN nodes(path) | node.name] AS nodes
      ORDER BY size(nodes) ASC
      LIMIT 1
    `,
    { skillId }
  );

  return pathRows[0]?.nodes ?? [];
}

export async function getSkillGapAnalysis(
  userId: string,
  explicitRoleId?: string
): Promise<SkillGapResult> {
  const targetRoleId = await resolveTargetRole(userId, explicitRoleId);

  const rows = await runUserQuery<{
    roleId: string;
    roleName: string;
    salaryGrowth: number;
    marketPercentile: number;
    skillId: string;
    skillName: string;
    category: string;
    current: number;
    target: number;
    weight: number;
    demandScore: number;
    learningWeeks: number;
  }>(
    userId,
    `
      MATCH (role:JobRole {id: $roleId})-[req:REQUIRES]->(skill:Skill)
      OPTIONAL MATCH (:User {id: $userId})-[hs:HAS_SKILL]->(skill)
      OPTIONAL MATCH (skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(task:Task)
      WITH role, req, skill, hs, count(DISTINCT task) AS totalTasks
      OPTIONAL MATCH (:User {id: $userId})-[completed:COMPLETED]->(done:Task)<-[:HAS_TASK]-(:LearningPath)<-[:HAS_PATH]-(skill)
      RETURN
        role.id AS roleId,
        role.name AS roleName,
        coalesce(role.salaryGrowth, 0) AS salaryGrowth,
        coalesce(role.marketPercentile, 0) AS marketPercentile,
        skill.id AS skillId,
        skill.name AS skillName,
        skill.category AS category,
        CASE
          WHEN totalTasks = 0 THEN coalesce(hs.proficiency, 0)
          WHEN coalesce(hs.proficiency, 0) > (toFloat(count(DISTINCT done)) / toFloat(totalTasks)) THEN coalesce(hs.proficiency, 0)
          ELSE toFloat(count(DISTINCT done)) / toFloat(totalTasks)
        END AS current,
        coalesce(req.target, req.weight, 0.6) AS target,
        coalesce(req.weight, 0.5) AS weight,
        coalesce(skill.demandScore, 0) AS demandScore,
        coalesce(skill.learningWeeks, 4) AS learningWeeks
      ORDER BY weight DESC, demandScore DESC
    `,
    { roleId: targetRoleId }
  );

  if (!rows.length) {
    return {
      targetRole: sentenceCase(targetRoleId.replace(/-/g, " ")),
      readiness: 0,
      estimatedWeeks: 0,
      missingSkills: 0,
      categories: [],
      priorityGaps: [],
      strengths: [],
      marketValueIncrease: 0,
      percentile: 0,
      bridgeNarrative: "No role requirements were found in the graph."
    };
  }

  const readinessNumerator = rows.reduce(
    (total, row) => total + Math.min(row.current, row.target) * row.weight,
    0
  );
  const readinessDenominator = rows.reduce((total, row) => total + row.target * row.weight, 0);
  const readiness = toPercent(readinessNumerator / readinessDenominator, 1);

  const categoryMap = new Map<string, { current: number[]; target: number[] }>();

  const priorityGaps = rows
    .map((row): SkillGapResult["priorityGaps"][number] => ({
      skillId: row.skillId,
      skillName: row.skillName,
      gapPercent: toPercent(clamp((row.target - row.current) / Math.max(row.target, 0.1), 0, 1), 0),
      urgency:
        row.target - row.current > 0.32 ? "critical" : row.target - row.current > 0.18 ? "high" : "medium",
      rationale: `${row.skillName} unlocks ${Math.round(row.weight * 100)}% of ${row.roleName}'s requirement surface.`
    }))
    .filter((gap) => gap.gapPercent > 0)
    .sort((left, right) => right.gapPercent - left.gapPercent)
    .slice(0, 4);

  for (const row of rows) {
    const bucket = categoryMap.get(row.category) ?? { current: [], target: [] };
    bucket.current.push(row.current);
    bucket.target.push(row.target);
    categoryMap.set(row.category, bucket);
  }

  const categories: SkillGapCategory[] = Array.from(categoryMap.entries()).map(([name, values]) => ({
    name,
    current: toPercent(average(values.current), 0),
    target: toPercent(average(values.target), 0)
  }));

  const strengths = rows
    .filter((row) => row.current >= Math.max(row.target * 0.9, 0.72))
    .slice(0, 4)
    .map((row) => row.skillName);

  const estimatedWeeks = Math.round(
    rows.reduce((total, row) => total + clamp(row.target - row.current, 0, 1) * row.learningWeeks, 0)
  );

  const primaryGap = priorityGaps[0];
  const bridgePath = primaryGap ? await getShortestBridgePath(userId, primaryGap.skillId) : [];
  const bridgeNarrative = primaryGap
    ? bridgePath.length > 1
      ? `The fastest bridge to ${rows[0].roleName} is pivoting your ${bridgePath[0]} strength toward ${primaryGap.skillName} via ${bridgePath.slice(1, -1).join(" -> ")}.`
      : `The highest-impact bridge is closing ${primaryGap.skillName} to increase readiness for ${rows[0].roleName}.`
    : `Your current skill graph is already strongly aligned with ${rows[0].roleName}.`;

  return {
    targetRole: rows[0].roleName,
    readiness,
    estimatedWeeks,
    missingSkills: priorityGaps.length,
    categories,
    priorityGaps,
    strengths,
    marketValueIncrease: rows[0].salaryGrowth,
    percentile: rows[0].marketPercentile,
    bridgeNarrative
  };
}

export async function getRecommendations(
  userId: string,
  explicitRoleId?: string
): Promise<Recommendation[]> {
  const gapAnalysis = await getSkillGapAnalysis(userId, explicitRoleId);
  const targetRoleId = await resolveTargetRole(userId, explicitRoleId);

  const rows = await runUserQuery<{
    skillId: string;
    skillName: string;
    demandScore: number;
    target: number;
    current: number;
  }>(
    userId,
    `
      MATCH (role:JobRole {id: $roleId})-[req:REQUIRES]->(skill:Skill)
      OPTIONAL MATCH (:User {id: $userId})-[hs:HAS_SKILL]->(skill)
      OPTIONAL MATCH (skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(task:Task)
      WITH role, req, skill, hs, count(DISTINCT task) AS totalTasks
      OPTIONAL MATCH (:User {id: $userId})-[completed:COMPLETED]->(done:Task)<-[:HAS_TASK]-(:LearningPath)<-[:HAS_PATH]-(skill)
      RETURN
        skill.id AS skillId,
        skill.name AS skillName,
        coalesce(skill.demandScore, 0) AS demandScore,
        coalesce(req.target, req.weight, 0.6) AS target,
        CASE
          WHEN totalTasks = 0 THEN coalesce(hs.proficiency, 0)
          WHEN coalesce(hs.proficiency, 0) > (toFloat(count(DISTINCT done)) / toFloat(totalTasks)) THEN coalesce(hs.proficiency, 0)
          ELSE toFloat(count(DISTINCT done)) / toFloat(totalTasks)
        END AS current
      ORDER BY demandScore DESC
    `,
    { roleId: targetRoleId }
  );

  const recommendations: Recommendation[] = [];

  for (const row of rows) {
    const lift = clamp(row.target - row.current, 0, 1);

    if (lift < 0.08) {
      continue;
    }

    const bridgePath = await getShortestBridgePath(userId, row.skillId);
    recommendations.push({
      skillId: row.skillId,
      skillName: row.skillName,
      reason: `${row.skillName} closes a major gap for ${gapAnalysis.targetRole} while riding strong market demand.`,
      matchScore: Math.round((lift * 0.62 + row.demandScore / 100 * 0.38) * 100),
      demandScore: row.demandScore,
      estimatedLift: Math.round(lift * 100),
      path: bridgePath
    });
  }

  return recommendations.sort((left, right) => right.matchScore - left.matchScore).slice(0, 5);
}

export async function getCareerPathScenario(
  userId: string,
  explicitRoleId?: string
): Promise<CareerPathScenario> {
  const targetRoleId = await resolveTargetRole(userId, explicitRoleId);

  const userRows = await runUserQuery<{ currentRole: string }>(
    userId,
    `
      MATCH (u:User {id: $userId})
      RETURN coalesce(u.role, "Current Role") AS currentRole
    `
  );

  const stepRows = await runUserQuery<{
    roleId: string;
    roleName: string;
    salaryGrowth: number;
    matchProbability: number;
    missingSkills: string[];
  }>(
    userId,
    `
      MATCH (role:JobRole)-[:REQUIRES]->(skill:Skill)
      OPTIONAL MATCH (:User {id: $userId})-[hs:HAS_SKILL]->(skill)
      WITH
        role,
        count(skill) AS totalReq,
        sum(CASE WHEN hs IS NULL THEN 0 ELSE 1 END) AS matchedCount,
        collect(CASE WHEN hs IS NULL THEN skill.name END)[..4] AS missingSkills
      RETURN
        role.id AS roleId,
        role.name AS roleName,
        coalesce(role.salaryGrowth, 0) AS salaryGrowth,
        round((toFloat(matchedCount) / totalReq) * 100, 1) AS matchProbability,
        [skill IN missingSkills WHERE skill IS NOT NULL] AS missingSkills
      ORDER BY CASE WHEN role.id = $targetRoleId THEN 1 ELSE 0 END DESC, matchProbability DESC
      LIMIT 3
    `,
    { targetRoleId }
  );

  const steps: CareerPathStep[] = stepRows.map((row) => ({
    roleId: row.roleId,
    roleName: row.roleName,
    matchProbability: row.matchProbability,
    salaryGrowth: row.salaryGrowth,
    missingSkills: row.missingSkills,
    timelineWeeks: Math.max(4, row.missingSkills.length * 4)
  }));

  const primary = steps[0];

  return {
    currentRole: userRows[0]?.currentRole ?? "Current Role",
    targetRole: primary?.roleName ?? sentenceCase(targetRoleId.replace(/-/g, " ")),
    simulationInsight: primary
      ? `${primary.roleName} offers the best momentum, but you should close ${primary.missingSkills.slice(0, 2).join(" and ")} first.`
      : "No path simulation is available yet.",
    activeBranch: primary?.roleName ?? "No active branch",
    steps,
    criticalGaps: primary?.missingSkills ?? []
  };
}

/**
 * Aggregated analytics snapshot — single query batch to avoid N+1 problem.
 * Fetches gap, recommendations, profile, competencies, and demand peaks in parallel.
 */
export async function getAnalyticsSnapshot(userId: string): Promise<AnalyticsSnapshot> {
  const [gap, recommendations, aggregated] = await Promise.all([
    getSkillGapAnalysis(userId),
    getRecommendations(userId),
    // Single aggregated query for profile + competencies + demand peaks
    runUserQuery<{
      xp: number;
      rank: string;
      topSkills: Array<{ name: string; proficiency: number }>;
      demandPeaks: Array<{ name: string; percentile: number; category: string }>;
    }>(
      userId,
      `
        MATCH (u:User {id: $userId})

        OPTIONAL MATCH (u)-[hs:HAS_SKILL]->(s:Skill)
        WITH u, s, hs
        ORDER BY hs.proficiency DESC
        WITH u,
             collect({name: s.name, proficiency: coalesce(hs.proficiency, 0.7)})[..5] AS topSkills

        OPTIONAL MATCH (u)-[:INTERESTED_IN]->(:JobRole)-[:REQUIRES]->(dSkill:Skill)
        WITH u, topSkills,
             collect(DISTINCT {
               name: dSkill.name,
               percentile: dSkill.demandScore,
               category: dSkill.category
             })[..3] AS demandPeaks

        RETURN
          coalesce(u.xp, 0) AS xp,
          coalesce(u.rank, "Signal Initiate") AS rank,
          topSkills,
          demandPeaks
      `
    )
  ]);

  const data = aggregated[0] ?? { xp: 0, rank: "Signal Initiate", topSkills: [], demandPeaks: [] };

  const demandPeaksTyped = data.demandPeaks.map((peak) => ({
    name: peak.name,
    percentile: peak.percentile ?? 0,
    accent: (peak.category === "Architecture" ? "green" : peak.category === "GenAI" ? "purple" : "blue") as "green" | "purple" | "blue"
  }));

  const averageDemand =
    demandPeaksTyped.reduce((sum, peak) => sum + peak.percentile, 0) / Math.max(demandPeaksTyped.length, 1);
  const neuralDelta = Number((averageDemand / 6.4 - (100 - gap.readiness) / 18).toFixed(1));

  const dynamicGrowthSeries = [
    { label: "Q1", personalGrowth: Math.round(gap.readiness * 0.3), marketGrowth: 24 },
    { label: "Q2", personalGrowth: Math.round(gap.readiness * 0.6), marketGrowth: 31 },
    { label: "Q3", personalGrowth: Math.round(gap.readiness * 0.8), marketGrowth: 35 },
    { label: "Current", personalGrowth: gap.readiness, marketGrowth: Math.round(averageDemand) }
  ];

  return {
    neuralDelta,
    timeToMasteryMonths: Number((gap.estimatedWeeks / 4).toFixed(1)),
    demandPeaks: demandPeaksTyped,
    growthSeries: dynamicGrowthSeries,
    competencies: data.topSkills.map((row, i) => {
      const diff = Math.round((row.proficiency - 0.75) * 100);
      let status = "";
      let accent: "green" | "red" | "blue" | "purple" = "green";

      if (diff > 5) {
        status = `Surpassing +${diff}%`;
      } else if (diff >= -5 && diff <= 5) {
        status = diff > 0 ? `Match: ${Math.round(row.proficiency * 100)}%` : "Benchmark Parity";
        accent = diff > 0 ? "green" : "blue";
      } else {
        status = `Gap: ${diff}%`;
        accent = "red";
      }

      const icons = ["Cloud", "Terminal", "Shield", "Database", "LayoutGrid"];
      return { name: row.name, status, accent, iconName: icons[i % icons.length] };
    }),
    insight:
      recommendations[0]?.reason ??
      `Your graph is converging toward ${gap.targetRole}, with the strongest remaining pressure around ${gap.priorityGaps[0]?.skillName ?? "advanced systems design"}.`,
    ranking: data.rank,
    nextRankXp: Math.max(0, 4200 - data.xp)
  };
}
