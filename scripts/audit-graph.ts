import { loadLocalEnv } from "@/scripts/_load-env";
import { runQuery, verifyConnection } from "@/lib/neo4j";

loadLocalEnv();

type CountRow = {
  users: number;
  skills: number;
  roles: number;
  tasks: number;
  paths: number;
  resumes: number;
  skillEdges: number;
  roleEdges: number;
};

type ReadinessRow = {
  usersWithSkills: number;
  usersWithTargets: number;
  usersWithSettings: number;
  usersWithResume: number;
};

type OrphanRow = {
  orphanTasks: number;
  orphanPaths: number;
  isolatedSkills: number;
};

type CoverageRow = {
  avgSkillsPerUser: number;
  avgRequiredSkillsPerRole: number;
  avgTasksPerPath: number;
};

async function main() {
  const connection = await verifyConnection();
  console.log(`[audit] connected to ${connection.name} at ${connection.address}`);

  const [counts] = await runQuery<CountRow>(`
    MATCH (u:User)
    WITH count(u) AS users
    MATCH (s:Skill)
    WITH users, count(s) AS skills
    MATCH (r:JobRole)
    WITH users, skills, count(r) AS roles
    MATCH (t:Task)
    WITH users, skills, roles, count(t) AS tasks
    MATCH (lp:LearningPath)
    WITH users, skills, roles, tasks, count(lp) AS paths
    OPTIONAL MATCH (ru:ResumeUpload)
    WITH users, skills, roles, tasks, paths, count(ru) AS resumes
    OPTIONAL MATCH (:Skill)-[rel:RELATED_TO]-(:Skill)
    WITH users, skills, roles, tasks, paths, resumes, count(rel) AS skillEdges
    OPTIONAL MATCH (:JobRole)-[req:REQUIRES]->(:Skill)
    RETURN users, skills, roles, tasks, paths, resumes, skillEdges, count(req) AS roleEdges
  `);

  const [readiness] = await runQuery<ReadinessRow>(`
    MATCH (u:User)
    RETURN
      count { (u)-[:HAS_SKILL]->(:Skill) } AS usersWithSkills,
      count { (u)-[:INTERESTED_IN]->(:JobRole) } AS usersWithTargets,
      count { (:UserSettings {userId: u.id}) } AS usersWithSettings,
      count { (:ResumeUpload)-[:BELONGS_TO]->(u) } AS usersWithResume
  `);

  const [orphans] = await runQuery<OrphanRow>(`
    OPTIONAL MATCH (t:Task)
    WHERE NOT (:LearningPath)-[:HAS_TASK]->(t)
    WITH count(t) AS orphanTasks
    OPTIONAL MATCH (lp:LearningPath)
    WHERE NOT (:Skill)-[:HAS_PATH]->(lp)
    WITH orphanTasks, count(lp) AS orphanPaths
    OPTIONAL MATCH (s:Skill)
    WHERE NOT ()-[:HAS_SKILL|RELATED_TO|REQUIRES]->(s) AND NOT (s)-[:RELATED_TO|HAS_PATH]->()
    RETURN orphanTasks, orphanPaths, count(s) AS isolatedSkills
  `);

  const [coverage] = await runQuery<CoverageRow>(`
    OPTIONAL MATCH (u:User)-[:HAS_SKILL]->(us:Skill)
    WITH round(toFloat(count(us)) / CASE WHEN count(DISTINCT u) = 0 THEN 1 ELSE count(DISTINCT u) END, 1) AS avgSkillsPerUser
    OPTIONAL MATCH (r:JobRole)-[:REQUIRES]->(rs:Skill)
    WITH avgSkillsPerUser, round(toFloat(count(rs)) / CASE WHEN count(DISTINCT r) = 0 THEN 1 ELSE count(DISTINCT r) END, 1) AS avgRequiredSkillsPerRole
    OPTIONAL MATCH (lp:LearningPath)-[:HAS_TASK]->(t:Task)
    RETURN
      avgSkillsPerUser,
      avgRequiredSkillsPerRole,
      round(toFloat(count(t)) / CASE WHEN count(DISTINCT lp) = 0 THEN 1 ELSE count(DISTINCT lp) END, 1) AS avgTasksPerPath
  `);

  const issues: string[] = [];

  if ((counts?.skills ?? 0) < 20) issues.push("Skill graph is too small for useful recommendation quality.");
  if ((counts?.roles ?? 0) < 5) issues.push("Role coverage is too thin for credible career-path advice.");
  if ((counts?.tasks ?? 0) === 0) issues.push("No tasks found, so learning pathways cannot guide user execution.");
  if ((readiness?.usersWithSkills ?? 0) === 0) issues.push("No users currently have graph-backed skills.");
  if ((orphans?.orphanTasks ?? 0) > 0) issues.push(`Found ${orphans.orphanTasks} orphan tasks with no learning path.`);
  if ((orphans?.orphanPaths ?? 0) > 0) issues.push(`Found ${orphans.orphanPaths} orphan learning paths with no parent skill.`);
  if ((orphans?.isolatedSkills ?? 0) > 0) issues.push(`Found ${orphans.isolatedSkills} isolated skills with weak graph utility.`);

  console.log("");
  console.log("[audit] product coverage");
  console.log(`- Users: ${counts?.users ?? 0}`);
  console.log(`- Skills: ${counts?.skills ?? 0}`);
  console.log(`- Roles: ${counts?.roles ?? 0}`);
  console.log(`- Tasks: ${counts?.tasks ?? 0}`);
  console.log(`- Learning paths: ${counts?.paths ?? 0}`);
  console.log(`- Resume uploads: ${counts?.resumes ?? 0}`);
  console.log(`- Skill edges: ${counts?.skillEdges ?? 0}`);
  console.log(`- Role requirement edges: ${counts?.roleEdges ?? 0}`);

  console.log("");
  console.log("[audit] personalization readiness");
  console.log(`- Users with skills: ${readiness?.usersWithSkills ?? 0}`);
  console.log(`- Users with target roles: ${readiness?.usersWithTargets ?? 0}`);
  console.log(`- Users with settings: ${readiness?.usersWithSettings ?? 0}`);
  console.log(`- Users with resume data: ${readiness?.usersWithResume ?? 0}`);

  console.log("");
  console.log("[audit] experience density");
  console.log(`- Avg skills per user: ${coverage?.avgSkillsPerUser ?? 0}`);
  console.log(`- Avg required skills per role: ${coverage?.avgRequiredSkillsPerRole ?? 0}`);
  console.log(`- Avg tasks per path: ${coverage?.avgTasksPerPath ?? 0}`);

  console.log("");
  if (issues.length === 0) {
    console.log("[audit] verdict: graph is structurally credible for user-facing testing.");
  } else {
    console.log("[audit] verdict: credibility gaps detected.");
    for (const issue of issues) {
      console.log(`- ${issue}`);
    }
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error("[audit] failed", error);
  process.exit(1);
});
