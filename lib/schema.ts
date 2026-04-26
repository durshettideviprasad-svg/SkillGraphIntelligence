import { executeWrite } from "@/lib/neo4j";

const schemaStatements = [
  // Node uniqueness constraints
  "CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE",
  "CREATE CONSTRAINT skill_id IF NOT EXISTS FOR (s:Skill) REQUIRE s.id IS UNIQUE",
  "CREATE CONSTRAINT job_role_id IF NOT EXISTS FOR (r:JobRole) REQUIRE r.id IS UNIQUE",
  "CREATE CONSTRAINT resume_upload_id IF NOT EXISTS FOR (r:ResumeUpload) REQUIRE r.id IS UNIQUE",
  "CREATE CONSTRAINT project_id IF NOT EXISTS FOR (p:Project) REQUIRE p.id IS UNIQUE",
  "CREATE CONSTRAINT experience_id IF NOT EXISTS FOR (e:Experience) REQUIRE e.id IS UNIQUE",
  "CREATE CONSTRAINT settings_user_id IF NOT EXISTS FOR (s:UserSettings) REQUIRE s.userId IS UNIQUE",
  "CREATE CONSTRAINT subskill_id IF NOT EXISTS FOR (ss:SubSkill) REQUIRE ss.id IS UNIQUE",
  "CREATE CONSTRAINT task_id IF NOT EXISTS FOR (t:Task) REQUIRE t.id IS UNIQUE",
  "CREATE CONSTRAINT path_id IF NOT EXISTS FOR (lp:LearningPath) REQUIRE lp.id IS UNIQUE",
  "CREATE CONSTRAINT mentor_ctx_id IF NOT EXISTS FOR (mc:MentorContext) REQUIRE mc.userId IS UNIQUE",

  // Lookup indexes
  "CREATE INDEX skill_slug IF NOT EXISTS FOR (s:Skill) ON (s.slug)",
  "CREATE INDEX job_role_slug IF NOT EXISTS FOR (r:JobRole) ON (r.slug)",
  "CREATE INDEX subskill_slug IF NOT EXISTS FOR (ss:SubSkill) ON (ss.slug)",
  "CREATE INDEX task_slug IF NOT EXISTS FOR (t:Task) ON (t.slug)",
  "CREATE INDEX task_priority IF NOT EXISTS FOR (t:Task) ON (t.priority)",

  // Performance indexes for streak/activity queries
  "CREATE INDEX user_last_activity IF NOT EXISTS FOR (u:User) ON (u.lastActivityAt)",
  "CREATE INDEX user_email IF NOT EXISTS FOR (u:User) ON (u.email)",
];

export async function ensureSchema() {
  for (const statement of schemaStatements) {
    await executeWrite(statement);
  }
}
