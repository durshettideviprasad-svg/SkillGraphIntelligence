import { runQuery } from "@/lib/neo4j";
import { runUserQuery, executeUserWrite } from "@/lib/db";

export interface LearningResource {
  id: string;
  title: string;
  type: "video" | "article" | "book" | "course";
  url: string;
  provider: string;
  level: string;
  duration?: string;
}

export interface LearningStep {
  skillId: string;
  skillName: string;
  category: string;
  importance: number;
  userProficiency: number;
  targetProficiency: number;
  estimatedWeeks: number;
  gap: number;
  resources: LearningResource[];
}

export interface TodoItem {
  id: string;
  taskId: string;
  skillId: string;
  skillName: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "completed";
  priority: "high" | "medium" | "low";
  xpReward: number;
  estimatedMinutes: number;
  dependencies: string[];
}

export interface RoleCompatibility {
  roleId: string;
  roleName: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  marketDemand: {
    percentile: number;
    salaryRange: string;
    growthTrend: "rising" | "stable" | "declining";
  };
  compatibilityLevel: "excellent" | "good" | "moderate" | "low";
}

export interface MarketDemandData {
  skillId: string;
  skillName: string;
  demandScore: number;
  salaryEstimate: number;
  trend: "rising" | "stable" | "declining";
  topLocations: string[];
  commonRoles: string[];
}

export interface LearningPath {
  targetRole: string;
  targetRoleName: string;
  readinessScore: number;
  totalSteps: number;
  estimatedWeeks: number;
  roleProgress: number;
  todoProgress: number;
  completedTodos: number;
  remainingTodos: number;
  roleCompleted: boolean;
  steps: LearningStep[];
  ownedSkills: string[];
  missingSkills: string[];
  todos: TodoItem[];
  compatibility: RoleCompatibility | null;
  marketDemand: MarketDemandData[];
}

const resourceTemplates: Record<string, LearningResource[]> = {
  python: [
    { id: "py-docs", title: "Python Official Documentation", type: "article", url: "https://docs.python.org/3/", provider: "Python.org", level: "All", duration: "∞" },
    { id: "py-crash-course", title: "Python Crash Course", type: "book", url: "https://ehmatthes.github.io/pcc_3e/", provider: "No Starch Press", level: "Beginner", duration: "4-6 weeks" },
    { id: "py-udemy", title: "Complete Python Bootcamp", type: "course", url: "https://www.udemy.com/course/complete-python-bootcamp/", provider: "Udemy", level: "Beginner", duration: "22 hours" }
  ],
  sql: [
    { id: "sql-mode", title: "SQL Mode", type: "article", url: "https://mode.org/sql-tutorial/", provider: "Mode", level: "All", duration: "∞" },
    { id: "sql-pgdocs", title: "PostgreSQL Tutorial", type: "article", url: "https://www.postgresql.org/docs/", provider: "PostgreSQL", level: "Intermediate", duration: "∞" }
  ],
  "machine-learning": [
    { id: "ml-andrewn", title: "Machine Learning Specialization", type: "course", url: "https://www.coursera.org/specializations/machine-learning-introduction", provider: "Coursera / Andrew Ng", level: "Intermediate", duration: "3 months" },
    { id: "ml-hands-on", title: "Hands-On Machine Learning", type: "book", url: "https://www.oreilly.com/library/view/hands-on-machine-learning/", provider: "O'Reilly", level: "Advanced", duration: "8 weeks" },
    { id: "ml-fastai", title: "Practical Deep Learning for Coders", type: "course", url: "https://course.fast.ai/", provider: "Fast.ai", level: "Intermediate", duration: "6 weeks" }
  ],
  "deep-learning": [
    { id: "dl-deepAICourse", title: "Deep Learning Specialization", type: "course", url: "https://www.coursera.org/specializations/deep-learning", provider: "Coursera / DeepLearning.ai", level: "Intermediate", duration: "5 months" },
    { id: "dl-understand-ml", title: "Understanding Deep Learning", type: "book", url: "https://udiumbook.com/", provider: "Jeremy Howard", level: "Intermediate", duration: "6 weeks" }
  ],
  nlp: [
    { id: "nlp-huggingface", title: "Hugging Face NLP Course", type: "course", url: "https://huggingface.co/learn/nlp-course", provider: "Hugging Face", level: "Intermediate", duration: "20 hours" },
    { id: "nlp-spacy", title: "Advanced NLP with spaCy", type: "book", url: "https://explosion.ai/blog/spacy-nlp-course-3", provider: "Explosion", level: "Advanced", duration: "4 weeks" }
  ],
  transformers: [
    { id: "xfmr-attention", title: "Attention Is All You Need", type: "article", url: "https://arxiv.org/abs/1706.03762", provider: "Google / arXiv", level: "Advanced", duration: "4 hours" },
    { id: "xfmr-lilian", title: "The Illustrated Transformer", type: "article", url: "https://jalammar.github.io/illustrated-transformer/", provider: "Jay Alammar", level: "Intermediate", duration: "2 hours" },
    { id: "xfmr-fastai", title: "Fast.ai NLP Course", type: "course", url: "https://www.fast.ai/2019/07/17/ray-rarch/", provider: "Fast.ai", level: "Advanced", duration: "6 weeks" }
  ],
  pytorch: [
    { id: "torch-docs", title: "PyTorch Official Tutorials", type: "article", url: "https://pytorch.org/tutorials/", provider: "PyTorch", level: "All", duration: "∞" },
    { id: "torch-d2l", title: "Dive into Deep Learning", type: "book", url: "https://d2l.ai/", provider: "D2L.ai", level: "Intermediate", duration: "10 weeks" }
  ],
  mlops: [
    { id: "mlops-google", title: "MLOps Fundamentals", type: "course", url: "https://www.cloudskillsboost.google/course_templates/118", provider: "Google Cloud", level: "Intermediate", duration: "6 hours" },
    { id: "mlops-full", title: "Production ML Systems", type: "article", url: "https://developers.google.com/machine-learning/production-ml", provider: "Google", level: "Advanced", duration: "3 hours" }
  ],
  kubernetes: [
    { id: "k8s-docs", title: "Kubernetes Documentation", type: "article", url: "https://kubernetes.io/docs/tutorials/", provider: "CNCF", level: "All", duration: "∞" },
    { id: "k8s-brewing", title: "Kubernetes in Action", type: "book", url: "https://www.manning.com/books/kubernetes-in-action", provider: "Manning", level: "Intermediate", duration: "8 weeks" }
  ],
  "distributed-systems": [
    { id: "ds-design", title: "Designing Data-Intensive Applications", type: "book", url: "https://dataintensive.net/", provider: "O'Reilly", level: "Advanced", duration: "10 weeks" },
    { id: "dsMIT", title: "MIT Distributed Systems", type: "course", url: "https://pdos.csail.mit.edu/6.824/", provider: "MIT", level: "Advanced", duration: "3 months" }
  ],
  "system-design": [
    { id: "sd-grokking", title: "Grokking the System Design Interview", type: "course", url: "https://www.educative.io/courses/grokking-the-system-design-interview", provider: "Educative", level: "Intermediate", duration: "4 weeks" },
    { id: "sd-hacking", title: "System Design Interview", type: "book", url: "https://systemdesign.one/", provider: "Alex Xu", level: "Advanced", duration: "6 weeks" }
  ],
  rag: [
    { id: "rag-llamaindex", title: "RAG with LlamaIndex", type: "article", url: "https://docs.llamaindex.ai/", provider: "LlamaIndex", level: "Intermediate", duration: "∞" },
    { id: "rag-deepseek", title: "RAG Tutorial", type: "course", url: "https://learn.deepset.ai/", provider: "deepset", level: "Beginner", duration: "2 hours" }
  ],
  "llm-orchestration": [
    { id: "llm-langchain", title: "LangChain Documentation", type: "article", url: "https://docs.langchain.com/", provider: "LangChain", level: "All", duration: "∞" },
    { id: "llm-autogen", title: "AutoGen by Microsoft", type: "article", url: "https://microsoft.github.io/autogen/", provider: "Microsoft", level: "Advanced", duration: "3 hours" }
  ],
  "vector-databases": [
    { id: "vec-pinecone", title: "Vector Database Fundamentals", type: "article", url: "https://www.pinecone.io/learn/", provider: "Pinecone", level: "All", duration: "2 hours" },
    { id: "vec-pgvector", title: "pgvector Setup", type: "article", url: "https://github.com/pgvector/pgvector", provider: "pgvector", level: "Intermediate", duration: "1 hour" }
  ],
  neo4j: [
    { id: "neo4j-docs", title: "Neo4j Documentation", type: "article", url: "https://neo4j.com/docs/", provider: "Neo4j", level: "All", duration: "∞" },
    { id: "neo4j-sandbox", title: "Neo4j Graph Academy", type: "course", url: "https://graphacademy.neo4j.com/", provider: "Neo4j", level: "All", duration: "6 hours" }
  ],
  statistics: [
    { id: "stat-khan", title: "Statistics & Probability", type: "course", url: "https://www.khanacademy.org/math/statistics-probability", provider: "Khan Academy", level: "Beginner", duration: "3 months" },
    { id: "stat-isr", title: "Introduction to Statistical Learning", type: "book", url: "https://www.statlearning.com/", provider: "Springer", level: "Intermediate", duration: "8 weeks" }
  ]
};

function getResourcesForSkill(skillId: string): LearningResource[] {
  return resourceTemplates[skillId] ?? [
    {
      id: `${skillId}-coursera`,
      title: `Coursera ${skillId.replace(/-/g, " ")} courses`,
      type: "course",
      url: `https://www.coursera.org/search?q=${skillId.replace(/-/g, "+")}`,
      provider: "Coursera",
      level: "All",
      duration: "4-8 weeks"
    },
    {
      id: `${skillId}-yt`,
      title: `${skillId.replace(/-/g, " ")} YouTube tutorials`,
      type: "video",
      url: `https://www.youtube.com/results?search_query=${skillId.replace(/-/g, "+")}+tutorial`,
      provider: "YouTube",
      level: "Beginner",
      duration: "10-20 hours"
    }
  ];
}

export async function syncLearningProgress(userId: string, roleId?: string) {
  const skillProgressRows = await runUserQuery<{
    skillId: string;
    totalTasks: number;
    completedTasks: number;
  }>(
    userId,
    `
      MATCH (s:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
      OPTIONAL MATCH (:User {id: $userId})-[completed:COMPLETED]->(t)
      RETURN
        s.id AS skillId,
        count(DISTINCT t) AS totalTasks,
        count(DISTINCT CASE WHEN completed IS NOT NULL THEN t END) AS completedTasks
    `
  );

  const progressRows = skillProgressRows
    .filter((row) => row.totalTasks > 0 && row.completedTasks > 0)
    .map((row) => ({
      skillId: row.skillId,
      proficiency: Number((row.completedTasks / row.totalTasks).toFixed(4)),
      confidence: Number(Math.min(0.98, 0.55 + (row.completedTasks / row.totalTasks) * 0.4).toFixed(4))
    }));

  if (progressRows.length) {
    await executeUserWrite(
      userId,
      `
        UNWIND $rows AS row
        MATCH (u:User {id: $userId})
        MATCH (s:Skill {id: row.skillId})
        MERGE (u)-[hs:HAS_SKILL]->(s)
        SET
          hs.proficiency = CASE
            WHEN coalesce(hs.proficiency, 0) > row.proficiency THEN hs.proficiency
            ELSE row.proficiency
          END,
          hs.confidence = CASE
            WHEN coalesce(hs.confidence, 0) > row.confidence THEN hs.confidence
            ELSE row.confidence
          END,
          hs.source = CASE
            WHEN coalesce(hs.source, '') = '' THEN 'learning-path'
            ELSE hs.source
          END,
          hs.updatedAt = datetime()
      `,
      { rows: progressRows }
    );
  }

  await executeUserWrite(
    userId,
    `
      MATCH (u:User {id: $userId})-[interest:INTERESTED_IN]->(role:JobRole)
      ${roleId ? "WHERE role.id = $roleId" : ""}
      OPTIONAL MATCH (role)-[req:REQUIRES]->(skill:Skill)
      OPTIONAL MATCH (u)-[hs:HAS_SKILL]->(skill)
      WITH
        u,
        role,
        interest,
        count(req) AS totalRequirements,
        count(CASE WHEN coalesce(hs.proficiency, 0) >= coalesce(req.target, req.weight, 0.6) * 0.9 THEN 1 END) AS satisfiedRequirements
      OPTIONAL MATCH (role)-[:REQUIRES]->(:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(task:Task)
      OPTIONAL MATCH (u)-[completed:COMPLETED]->(task)
      WITH
        role,
        interest,
        totalRequirements,
        satisfiedRequirements,
        count(DISTINCT task) AS totalRoleTasks,
        count(DISTINCT CASE WHEN completed IS NOT NULL THEN task END) AS completedRoleTasks
      SET
        interest.progress = CASE
          WHEN totalRequirements = 0 THEN 0
          ELSE toFloat(satisfiedRequirements) / toFloat(totalRequirements)
        END,
        interest.todoProgress = CASE
          WHEN totalRoleTasks = 0 THEN 0
          ELSE toFloat(completedRoleTasks) / toFloat(totalRoleTasks)
        END,
        interest.status = CASE
          WHEN totalRoleTasks > 0 AND completedRoleTasks = totalRoleTasks THEN 'completed'
          WHEN totalRequirements > 0 AND satisfiedRequirements = totalRequirements THEN 'ready'
          ELSE 'active'
        END,
        interest.completedAt = CASE
          WHEN totalRoleTasks > 0 AND completedRoleTasks = totalRoleTasks THEN coalesce(interest.completedAt, timestamp())
          ELSE interest.completedAt
        END,
        interest.updatedAt = datetime()
    `,
    roleId ? { roleId } : {}
  );
}

export async function getLearningPath(userId: string, targetRoleId?: string) {
  const roleId = targetRoleId ?? "senior-ai-engineer";

  await syncLearningProgress(userId, roleId);

  const [roleRows, todos, compatibility, skillIds, roleProgressRows] = await Promise.all([
    runQuery<{
      id: string; name: string; description: string;
      skillId: string; weight: number; target: number;
      skillName: string; category: string; learningWeeks: number;
      userProficiency: number;
    }>(
      `
        MATCH (role:JobRole {id: $targetRoleId})-[req:REQUIRES]->(s:Skill)
        OPTIONAL MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s)
        OPTIONAL MATCH (s)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(task:Task)
        WITH role, req, s, hs, count(DISTINCT task) AS totalTasks
        OPTIONAL MATCH (u:User {id: $userId})-[completed:COMPLETED]->(done:Task)<-[:HAS_TASK]-(:LearningPath)<-[:HAS_PATH]-(s)
        RETURN
          role.id AS id,
          role.name AS name,
          coalesce(role.description, '') AS description,
          s.id AS skillId,
          s.name AS skillName,
          s.category AS category,
          coalesce(s.learningWeeks, 4) AS learningWeeks,
          coalesce(req.weight, 0.7) AS weight,
          coalesce(req.target, 0.7) AS target,
          CASE
            WHEN totalTasks = 0 THEN coalesce(hs.proficiency, 0)
            WHEN coalesce(hs.proficiency, 0) > (toFloat(count(DISTINCT done)) / toFloat(totalTasks)) THEN coalesce(hs.proficiency, 0)
            ELSE toFloat(count(DISTINCT done)) / toFloat(totalTasks)
          END AS userProficiency
        ORDER BY weight DESC
      `,
      { 
        targetRoleId: roleId,
        userId 
      }),
    getLearningTodos(userId, roleId),
    getRoleCompatibility(userId, roleId),
    runQuery<{ skillId: string }>(
      `MATCH (role:JobRole {id: $roleId})-[req:REQUIRES]->(s:Skill) RETURN s.id AS skillId`,
      { roleId }
    ).then(rows => rows.map(r => r.skillId)),
    runUserQuery<{
      roleProgress: number;
      todoProgress: number;
      status: string;
    }>(
      userId,
      `
        MATCH (:User {id: $userId})-[interest:INTERESTED_IN]->(role:JobRole {id: $roleId})
        RETURN
          round(coalesce(interest.progress, 0) * 100, 1) AS roleProgress,
          round(coalesce(interest.todoProgress, 0) * 100, 1) AS todoProgress,
          coalesce(interest.status, 'active') AS status
      `,
      { roleId }
    )
  ]);

  const marketDemand = await getMarketDemandForSkills(skillIds);

  if (!roleRows.length) {
    return null;
  }

  const role = roleRows[0];
  const steps: LearningStep[] = roleRows.map((row) => ({
    skillId: row.skillId,
    skillName: row.skillName,
    category: row.category,
    importance: row.weight,
    userProficiency: row.userProficiency,
    targetProficiency: row.target,
    estimatedWeeks: row.learningWeeks,
    gap: Math.max(0, row.target - row.userProficiency),
    resources: getResourcesForSkill(row.skillId)
  }));

  const ownedSkills = steps
    .filter((s) => s.userProficiency >= s.targetProficiency * 0.9)
    .map((s) => s.skillName);

  const missingSkills = steps
    .filter((s) => s.userProficiency < s.targetProficiency * 0.9)
    .map((s) => s.skillName);

  const readinessScore =
    steps.length > 0
      ? ownedSkills.length / steps.length
      : 0;

  const estimatedWeeks = steps
    .filter((s) => s.userProficiency < s.targetProficiency)
    .reduce((sum, s) => sum + s.estimatedWeeks, 0);

  const completedTodos = todos.filter((todo) => todo.status === "completed").length;
  const remainingTodos = todos.length - completedTodos;
  const roleProgress = roleProgressRows[0]?.roleProgress ?? readinessScore * 100;
  const todoProgress = roleProgressRows[0]?.todoProgress ?? (todos.length ? (completedTodos / todos.length) * 100 : 0);
  const roleCompleted = roleProgressRows[0]?.status === "completed" || (todos.length > 0 && completedTodos === todos.length);

  return {
    targetRole: role.id,
    targetRoleName: role.name,
    readinessScore: Math.round(readinessScore * 100),
    totalSteps: steps.length,
    estimatedWeeks,
    roleProgress: Math.round(roleProgress),
    todoProgress: Math.round(todoProgress),
    completedTodos,
    remainingTodos,
    roleCompleted,
    steps: steps.sort((a, b) => b.importance - a.importance),
    ownedSkills,
    missingSkills,
    todos,
    compatibility,
    marketDemand
  };
}

export async function getAllRoles() {
  return runQuery<{
    id: string; name: string; slug: string;
    description: string; salaryGrowth: number; marketPercentile: number;
  }>(
    `
      MATCH (r:JobRole)
      RETURN r.id AS id, r.name AS name, r.slug AS slug,
             coalesce(r.description, '') AS description,
             coalesce(r.salaryGrowth, 0) AS salaryGrowth,
             coalesce(r.marketPercentile, 0) AS marketPercentile
      ORDER BY marketPercentile DESC
    `
  );
}

export async function getUserInterestedRoles(userId: string) {
  return runUserQuery<{ id: string; name: string; description: string }>(
    userId,
    `
      MATCH (u:User {id: $userId})-[:INTERESTED_IN]->(r:JobRole)
      RETURN r.id AS id, r.name AS name, coalesce(r.description, '') AS description
    `
  );
}

export async function setInterestedRole(userId: string, roleId: string) {
  await executeUserWrite(userId,
    `
      MATCH (u:User {id: $userId})
      MATCH (r:JobRole {id: $roleId})
      MERGE (u)-[:INTERESTED_IN]->(r)
    `,
    { roleId }
  );
}

export async function removeInterestedRole(userId: string, roleId: string) {
  await executeUserWrite(userId,
    `
      MATCH (u:User {id: $userId})-[ir:INTERESTED_IN]->(r:JobRole {id: $roleId})
      DELETE ir
    `,
    { roleId }
  );
}

export async function getLearningTodos(userId: string, targetRoleId: string): Promise<TodoItem[]> {
  const rows = await runUserQuery<{
    taskId: string;
    taskTitle: string;
    taskDescription: string;
    skillId: string;
    skillName: string;
    xpReward: number;
    duration: number;
    priority: string;
    isCompleted: boolean;
    isInProgress: boolean;
    isUnlocked: boolean;
    dependencies: string[];
  }>(
    userId,
    `
      MATCH (role:JobRole {id: $targetRoleId})-[req:REQUIRES]->(s:Skill)
      MATCH (s)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
      OPTIONAL MATCH (u:User {id: $userId})-[r:COMPLETED]->(t)
      OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
      OPTIONAL MATCH (u)-[unlock:UNLOCKED]->(t)
      OPTIONAL MATCH (t)-[:DEPENDS_ON]->(dep:Task)
      WHERE NOT (u)-[:COMPLETED]->(dep)
      
      WITH t, s, r, ip,
           (unlock IS NOT NULL OR NOT exists { (t)-[:DEPENDS_ON]->() }) AS isUnlocked,
           count(dep) > 0 AS hasUnmetDeps
      
      WHERE isUnlocked OR NOT hasUnmetDeps
      
      RETURN 
        t.id AS taskId,
        t.title AS taskTitle,
        coalesce(t.description, '') AS taskDescription,
        s.id AS skillId,
        s.name AS skillName,
        coalesce(t.xpReward, 50) AS xpReward,
        coalesce(t.duration, 15) AS duration,
        coalesce(t.priority, 'medium') AS priority,
        r IS NOT NULL AS isCompleted,
        ip IS NOT NULL AS isInProgress,
        isUnlocked AS isUnlocked,
        [] AS dependencies
      ORDER BY 
        CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC,
        xpReward DESC
      LIMIT 20
    `,
    { targetRoleId }
  );

  return rows.map(row => ({
    id: `todo-${row.taskId}`,
    taskId: row.taskId,
    skillId: row.skillId,
    skillName: row.skillName,
    title: row.taskTitle,
    description: row.taskDescription,
    status: row.isCompleted ? "completed" : row.isInProgress ? "in_progress" : "pending",
    priority: row.priority as "high" | "medium" | "low",
    xpReward: row.xpReward,
    estimatedMinutes: row.duration,
    dependencies: row.dependencies
  }));
}

export async function getRoleCompatibility(userId: string, roleId: string): Promise<RoleCompatibility | null> {
  const rows = await runQuery<{
    roleId: string;
    roleName: string;
    requiredSkillId: string;
    requiredSkillName: string;
    weight: number;
    target: number;
    userProficiency: number;
    salaryMin: number;
    salaryMax: number;
    growthTrend: string;
    marketPercentile: number;
  }>(
    `
      MATCH (role:JobRole {id: $roleId})-[req:REQUIRES]->(s:Skill)
      OPTIONAL MATCH (u:User {id: $userId})-[hs:HAS_SKILL]->(s)
      OPTIONAL MATCH (s)-[:HAS_MARKET_DATA]->(md:MarketData)
      
      RETURN 
        role.id AS roleId,
        role.name AS roleName,
        s.id AS requiredSkillId,
        s.name AS requiredSkillName,
        coalesce(req.weight, 0.7) AS weight,
        coalesce(req.target, 0.7) AS target,
        coalesce(hs.proficiency, 0) AS userProficiency,
        coalesce(md.salaryMin, 80000) AS salaryMin,
        coalesce(md.salaryMax, 200000) AS salaryMax,
        coalesce(md.trend, 'stable') AS growthTrend,
        coalesce(role.marketPercentile, 50) AS marketPercentile
      ORDER BY weight DESC
    `,
    { roleId, userId }
  );

  if (!rows.length) return null;

  const roleName = rows[0].roleName;
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  let totalWeight = 0;
  let matchedWeight = 0;

  for (const row of rows) {
    totalWeight += row.target;
    if (row.userProficiency >= row.target * 0.8) {
      matchedSkills.push(row.requiredSkillName);
      matchedWeight += row.target;
    } else {
      missingSkills.push(row.requiredSkillName);
    }
  }

  const matchScore = totalWeight > 0 ? (matchedWeight / totalWeight) * 100 : 0;
  const avgSalary = (rows[0].salaryMin + rows[0].salaryMax) / 2;

  let compatibilityLevel: "excellent" | "good" | "moderate" | "low";
  if (matchScore >= 80) compatibilityLevel = "excellent";
  else if (matchScore >= 60) compatibilityLevel = "good";
  else if (matchScore >= 40) compatibilityLevel = "moderate";
  else compatibilityLevel = "low";

  return {
    roleId: rows[0].roleId,
    roleName,
    matchScore: Math.round(matchScore),
    matchedSkills,
    missingSkills,
    marketDemand: {
      percentile: rows[0].marketPercentile,
      salaryRange: `$${Math.round(avgSalary/1000)}k-$ ${Math.round(rows[0].salaryMax/1000)}k`,
      growthTrend: rows[0].growthTrend as "rising" | "stable" | "declining"
    },
    compatibilityLevel
  };
}

export async function getMarketDemandForSkills(skillIds: string[]): Promise<MarketDemandData[]> {
  if (!skillIds.length) return [];

  const rows = await runQuery<{
    skillId: string;
    skillName: string;
    demandScore: number;
    salaryEstimate: number;
    trend: string;
    topLocations: string[];
    commonRoles: string[];
  }>(
    `
      MATCH (s:Skill)
      WHERE s.id IN $skillIds
      OPTIONAL MATCH (s)-[:HAS_MARKET_DATA]->(md:MarketData)
      
      RETURN 
        s.id AS skillId,
        s.name AS skillName,
        coalesce(md.demandScore, 50) AS demandScore,
        coalesce(md.salaryEstimate, 90000) AS salaryEstimate,
        coalesce(md.trend, 'stable') AS trend,
        coalesce(md.topLocations, ['Remote', 'US', 'EU']) AS topLocations,
        coalesce(md.commonRoles, ['Engineer', 'Developer']) AS commonRoles
    `,
    { skillIds }
  );

  return rows.map(row => ({
    skillId: row.skillId,
    skillName: row.skillName,
    demandScore: row.demandScore,
    salaryEstimate: row.salaryEstimate,
    trend: row.trend as "rising" | "stable" | "declining",
    topLocations: row.topLocations,
    commonRoles: row.commonRoles
  }));
}

export async function getSkillBasedTodos(userId: string, skillId: string): Promise<TodoItem[]> {
  const rows = await runUserQuery<{
    taskId: string;
    taskTitle: string;
    taskDescription: string;
    skillId: string;
    skillName: string;
    xpReward: number;
    duration: number;
    priority: string;
    isCompleted: boolean;
    isInProgress: boolean;
  }>(
    userId,
    `
      MATCH (s:Skill {id: $skillId})-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
      OPTIONAL MATCH (u:User {id: $userId})-[r:COMPLETED]->(t)
      OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
      
      RETURN 
        t.id AS taskId,
        t.title AS taskTitle,
        coalesce(t.description, '') AS taskDescription,
        s.id AS skillId,
        s.name AS skillName,
        coalesce(t.xpReward, 50) AS xpReward,
        coalesce(t.duration, 15) AS duration,
        coalesce(t.priority, 'medium') AS priority,
        r IS NOT NULL AS isCompleted,
        ip IS NOT NULL AS isInProgress
      ORDER BY 
        CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC,
        xpReward DESC
    `,
    { skillId }
  );

  return rows.map(row => ({
    id: `todo-${row.taskId}`,
    taskId: row.taskId,
    skillId: row.skillId,
    skillName: row.skillName,
    title: row.taskTitle,
    description: row.taskDescription,
    status: row.isCompleted ? "completed" : row.isInProgress ? "in_progress" : "pending",
    priority: row.priority as "high" | "medium" | "low",
    xpReward: row.xpReward,
    estimatedMinutes: row.duration,
    dependencies: []
  }));
}
