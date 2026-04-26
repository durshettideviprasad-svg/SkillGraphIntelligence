import {
  defaultSettings,
  defaultUser,
  defaultUserInterests,
  defaultUserSkills,
  roleRequirements,
  seedLearningPaths,
  seedRoles,
  seedSkills,
  seedTasks,
  skillRelationships
} from "@/data/seed/seed-data";
import { ensureSchema } from "@/lib/schema";
import { executeWrite, verifyConnection } from "@/lib/neo4j";
import { ensureUserProfile } from "@/services/user.service";
import { loadLocalEnv } from "@/scripts/_load-env";

loadLocalEnv();
const BATCH_SIZE = 250;

async function writeInBatches<T>(rows: T[], work: (batch: T[]) => Promise<void>) {
  for (let index = 0; index < rows.length; index += BATCH_SIZE) {
    const currentBatch = Math.floor(index / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(rows.length / BATCH_SIZE);
    console.log(`[seed] batch ${currentBatch}/${totalBatches} (${Math.min(index + BATCH_SIZE, rows.length)}/${rows.length})`);
    await work(rows.slice(index, index + BATCH_SIZE));
  }
}

async function seedSkillsAndRoles() {
  console.log(`[seed] upserting ${seedSkills.length} skills`);
  await writeInBatches(seedSkills, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (s:Skill {id: row.id})
        SET
          s.slug = row.slug,
          s.name = row.name,
          s.category = row.category,
          s.description = row.description,
          s.demandScore = row.demandScore,
          s.trendScore = row.trendScore,
          s.learningWeeks = row.learningWeeks,
          s.aliases = row.aliases,
          s.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log(`[seed] upserting ${seedRoles.length} roles`);
  await writeInBatches(seedRoles, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (r:JobRole {id: row.id})
        SET
          r.slug = row.slug,
          r.name = row.name,
          r.description = row.description,
          r.salaryGrowth = row.salaryGrowth,
          r.marketPercentile = row.marketPercentile,
          r.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log(`[seed] upserting ${seedLearningPaths.length} learning paths`);
  await writeInBatches(seedLearningPaths, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (lp:LearningPath {id: row.id})
        SET
          lp.name = row.name,
          lp.description = row.description,
          lp.slug = row.id,
          lp.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log(`[seed] upserting ${seedTasks.length} tasks`);
  await writeInBatches(seedTasks, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (t:Task {id: row.id})
        SET
          t.slug = row.slug,
          t.title = row.title,
          t.description = row.description,
          t.priority = row.priority,
          t.duration = row.duration,
          t.xpReward = row.xpReward,
          t.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log("[seed] linking skills to learning paths");
  await writeInBatches(
    seedLearningPaths.map((path) => ({ skillId: path.skillId, pathId: path.id })),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (s:Skill {id: row.skillId})
          MATCH (lp:LearningPath {id: row.pathId})
          MERGE (s)-[:HAS_PATH]->(lp)
        `,
        { rows: batch }
      );
    }
  );

  console.log("[seed] linking learning paths to tasks");
  await writeInBatches(
    seedTasks.map((task) => ({ pathId: task.pathId, taskId: task.id })),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (lp:LearningPath {id: row.pathId})
          MATCH (t:Task {id: row.taskId})
          MERGE (lp)-[:HAS_TASK]->(t)
        `,
        { rows: batch }
      );
    }
  );

  console.log("[seed] linking task dependencies");
  await writeInBatches(
    seedTasks.flatMap((task) => (task.dependsOn ?? []).map((dependsOnId) => ({ taskId: task.id, dependsOnId }))),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (task:Task {id: row.taskId})
          MATCH (dependency:Task {id: row.dependsOnId})
          MERGE (task)-[:DEPENDS_ON]->(dependency)
        `,
        { rows: batch }
      );
    }
  );

  console.log(`[seed] linking ${skillRelationships.length} skill relationships`);
  await writeInBatches(
    skillRelationships.map(([sourceId, targetId, weight]) => ({ sourceId, targetId, weight })),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (source:Skill {id: row.sourceId})
          MATCH (target:Skill {id: row.targetId})
          MERGE (source)-[rel:RELATED_TO]-(target)
          SET rel.weight = row.weight, rel.updatedAt = datetime()
        `,
        { rows: batch }
      );
    }
  );

  const totalRequirements = Object.values(roleRequirements).reduce((sum, requirements) => sum + requirements.length, 0);
  console.log(`[seed] linking ${totalRequirements} role requirements`);
  await writeInBatches(
    Object.entries(roleRequirements).flatMap(([roleId, requirements]) =>
      requirements.map((requirement) => ({ roleId, ...requirement }))
    ),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (role:JobRole {id: row.roleId})
          MATCH (skill:Skill {id: row.skillId})
          MERGE (role)-[rel:REQUIRES]->(skill)
          SET
            rel.weight = row.weight,
            rel.target = row.target,
            rel.updatedAt = datetime()
        `,
        { rows: batch }
      );
    }
  );
}

async function seedUser() {
  console.log(`[seed] ensuring default user ${defaultUser.id}`);
  await ensureUserProfile(defaultUser.id);

  console.log("[seed] updating default user profile");
  await executeWrite(
    `
      MATCH (u:User {id: $userId})
      SET
        u.name = $name,
        u.role = $role,
        u.currentRoleSlug = $currentRoleSlug,
        u.tagline = $tagline,
        u.xp = $xp,
        u.rank = $rank,
        u.certifications = $certifications
    `,
    {
      userId: defaultUser.id,
      ...defaultUser
    }
  );

  console.log(`[seed] attaching ${defaultUserSkills.length} default user skills`);
  await writeInBatches(
    defaultUserSkills.map((skill) => ({
      userId: defaultUser.id,
      ...skill
    })),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (u:User {id: row.userId})
          MATCH (s:Skill {id: row.skillId})
          MERGE (u)-[rel:HAS_SKILL]->(s)
          SET
            rel.proficiency = row.proficiency,
            rel.confidence = row.confidence,
            rel.source = 'seed',
            rel.updatedAt = datetime()
        `,
        { rows: batch }
      );
    }
  );

  console.log(`[seed] attaching ${defaultUserInterests.length} default role interests`);
  await writeInBatches(
    defaultUserInterests.map((roleId) => ({ userId: defaultUser.id, roleId })),
    async (batch) => {
      await executeWrite(
        `
          UNWIND $rows AS row
          MATCH (u:User {id: row.userId})
          MATCH (r:JobRole {id: row.roleId})
          MERGE (u)-[:INTERESTED_IN]->(r)
        `,
        { rows: batch }
      );
    }
  );

  console.log("[seed] storing default settings");
  await executeWrite(
    `
      MERGE (s:UserSettings {userId: $userId})
      SET
        s.physicsEngineEnabled = $physicsEngineEnabled,
        s.glowIntensity = $glowIntensity,
        s.pathOpacity = $pathOpacity,
        s.defaultZoom = $defaultZoom,
        s.voiceSignature = $voiceSignature,
        s.proactiveAdvice = $proactiveAdvice,
        s.personalitySpectrum = $personalitySpectrum,
        s.emailNotifications = coalesce($emailNotifications, true),
        s.pushNotifications = coalesce($pushNotifications, true),
        s.weeklyDigest = coalesce($weeklyDigest, true),
        s.targetRole = coalesce($targetRole, 'senior-ai-engineer'),
        s.geminiApiKey = coalesce($geminiApiKey, ''),
        s.updatedAt = datetime()
    `,
    {
      userId: defaultUser.id,
      ...defaultSettings
    }
  );
}

async function main() {
  console.log("[seed] verifying Neo4j connectivity");
  await verifyConnection();
  console.log("[seed] ensuring schema");
  await ensureSchema();
  console.log("[seed] schema ready");
  await seedSkillsAndRoles();
  await seedUser();
  console.log("SkillGraph AI seed completed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
