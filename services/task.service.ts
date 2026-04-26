import { runUserQuery, executeUserWriteReturning, runUserTransaction } from "@/lib/db";
import type { TaskCompletionResult, TaskDetail, TaskState, UserProgress } from "@/types/domain";

export interface TaskNode {
  id: string;
  title: string;
  description: string;
  status: TaskState;
  xpReward: number;
  duration: number;
  priority: "high" | "medium" | "low";
}

// ─── Skill Breakdown (Skill → LearningPath → Tasks) ────────────────────────

export async function getSkillBreakdown(userId: string, skillId: string): Promise<TaskNode[]> {
  const rows = await runUserQuery<{
    taskId: string;
    title: string;
    description: string;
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
    MATCH (s:Skill {id: $skillId})-[:HAS_PATH]->(lp:LearningPath)-[:HAS_TASK]->(t:Task)
    OPTIONAL MATCH (u:User {id: $userId})-[r:COMPLETED]->(t)
    OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
    OPTIONAL MATCH (u)-[unlock:UNLOCKED]->(t)
    OPTIONAL MATCH (t)-[:DEPENDS_ON]->(dep:Task)
    WHERE NOT (u)-[:COMPLETED]->(dep)
    RETURN 
      t.id AS taskId,
      t.title AS title,
      coalesce(t.description, '') AS description,
      coalesce(t.xpReward, 50) AS xpReward,
      coalesce(t.duration, 15) AS duration,
      coalesce(t.priority, 'medium') AS priority,
      r IS NOT NULL AS isCompleted,
      ip IS NOT NULL AS isInProgress,
      (unlock IS NOT NULL OR NOT exists { (t)-[:DEPENDS_ON]->() }) AS isUnlocked,
      collect(DISTINCT dep.id) AS dependencies
    `,
    { skillId }
  );

  return rows.map(row => ({
    id: row.taskId,
    title: row.title,
    description: row.description,
    xpReward: row.xpReward,
    duration: row.duration,
    priority: row.priority as "high" | "medium" | "low",
    status: row.isCompleted
      ? "completed"
      : row.isInProgress
        ? "in_progress"
        : row.isUnlocked
          ? "active"
          : "locked"
  }));
}

// ─── Task Detail ────────────────────────────────────────────────────────────

export async function getTaskDetail(userId: string, taskId: string): Promise<TaskDetail | null> {
  const rows = await runUserQuery<{
    id: string;
    title: string;
    description: string;
    xpReward: number;
    duration: number;
    priority: string;
    isCompleted: boolean;
    isInProgress: boolean;
    isUnlocked: boolean;
    completedAt: number | null;
    startedAt: number | null;
    skillName: string;
    subSkillName: string | null;
    dependencies: Array<{ id: string; title: string; isCompleted: boolean }>;
    unlocksTaskIds: string[];
  }>(
    userId,
    `
    MATCH (t:Task {id: $taskId})
    OPTIONAL MATCH (u:User {id: $userId})-[r:COMPLETED]->(t)
    OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
    OPTIONAL MATCH (u)-[unlock:UNLOCKED]->(t)
    
    OPTIONAL MATCH (t)-[:DEPENDS_ON]->(dep:Task)
    OPTIONAL MATCH (u)-[depR:COMPLETED]->(dep)
    
    OPTIONAL MATCH (next:Task)-[:DEPENDS_ON]->(t)
    
    OPTIONAL MATCH (s:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t)
    
    OPTIONAL MATCH (ss:SubSkill)-[:HAS_TASK]->(t)

    RETURN
      t.id AS id,
      t.title AS title,
      coalesce(t.description, '') AS description,
      coalesce(t.xpReward, 50) AS xpReward,
      coalesce(t.duration, 15) AS duration,
      coalesce(t.priority, 'medium') AS priority,
      r IS NOT NULL AS isCompleted,
      ip IS NOT NULL AS isInProgress,
      (unlock IS NOT NULL OR NOT exists { (t)-[:DEPENDS_ON]->() }) AS isUnlocked,
      r.completedAt AS completedAt,
      ip.startedAt AS startedAt,
      coalesce(s.name, 'Unknown') AS skillName,
      ss.name AS subSkillName,
      collect(DISTINCT {id: dep.id, title: dep.title, isCompleted: depR IS NOT NULL}) AS dependencies,
      collect(DISTINCT next.id) AS unlocksTaskIds
    `,
    { taskId }
  );

  if (!rows.length) return null;

  const row = rows[0];
  const status: TaskState = row.isCompleted
    ? "completed"
    : row.isInProgress
      ? "in_progress"
      : row.isUnlocked
        ? "active"
        : "locked";

  return {
    ...row,
    subSkillName: row.subSkillName ?? undefined,
    status,
    priority: row.priority as "high" | "medium" | "low",
    completedAt: row.completedAt ?? undefined,
    startedAt: row.startedAt ?? undefined,
  };
}

// ─── Start Task (IN_PROGRESS) ───────────────────────────────────────────────

export async function startTask(userId: string, taskId: string) {
  await executeUserWriteReturning(
    userId,
    `
    MATCH (u:User {id: $userId}), (t:Task {id: $taskId})
    WHERE NOT (u)-[:COMPLETED]->(t)
    MERGE (u)-[ip:IN_PROGRESS]->(t)
    ON CREATE SET ip.startedAt = timestamp()
    RETURN t.id AS taskId
    `,
    { taskId }
  );
}

// ─── Atomic Task Completion (Transaction) ───────────────────────────────────
/**
 * Atomic task completion with explicit transaction.
 * All-or-nothing: mark complete → add XP → update streak → unlock dependents.
 * No duplicate completions. Uses Neo4j managed transactions for consistency.
 */
export async function markTaskComplete(userId: string, taskId: string): Promise<TaskCompletionResult> {
  const results = await executeUserWriteReturning<{
    totalXp: number;
    streak: number;
    dailyCount: number;
    xpEarned: number;
    unlockedTaskIds: string[];
  }>(
    userId,
    `
    MATCH (u:User {id: $userId}), (t:Task {id: $taskId})
    
    // Prevent duplicate completion
    WHERE NOT (u)-[:COMPLETED]->(t)
    
    // Remove IN_PROGRESS if exists
    OPTIONAL MATCH (u)-[ip:IN_PROGRESS]->(t)
    DELETE ip
    
    // Mark completed
    CREATE (u)-[r:COMPLETED {completedAt: timestamp()}]->(t)
    
    // Atomic XP + Streak update
    WITH u, t, coalesce(t.xpReward, 50) AS earned
    SET u.xp = coalesce(u.xp, 0) + earned,
        u.streak = CASE
          WHEN coalesce(u.tasksCompletedToday, 0) = 0 THEN coalesce(u.streak, 0) + 1
          ELSE u.streak
        END,
        u.tasksCompletedToday = coalesce(u.tasksCompletedToday, 0) + 1,
        u.lastActivityAt = timestamp()
    
    WITH u, t, earned
    
    // Unlock dependent tasks where ALL deps are met
    OPTIONAL MATCH (next:Task)-[:DEPENDS_ON]->(t)
    WHERE ALL(dep IN [(next)-[:DEPENDS_ON]->(d) | d] WHERE (u)-[:COMPLETED]->(dep))
    FOREACH (n IN CASE WHEN next IS NOT NULL THEN [next] ELSE [] END |
      MERGE (u)-[:UNLOCKED]->(n)
    )
    
    RETURN
      u.xp AS totalXp,
      u.streak AS streak,
      u.tasksCompletedToday AS dailyCount,
      earned AS xpEarned,
      collect(DISTINCT next.id) AS unlockedTaskIds
    `,
    { taskId }
  );

  if (!results.length) {
    return {
      success: false,
      totalXp: 0,
      streak: 0,
      dailyCount: 0,
      unlockedTaskIds: [],
      xpEarned: 0
    };
  }

  const r = results[0];
  return {
    success: true,
    totalXp: r.totalXp,
    streak: r.streak,
    dailyCount: r.dailyCount,
    unlockedTaskIds: r.unlockedTaskIds.filter(Boolean),
    xpEarned: r.xpEarned
  };
}

// ─── Resume → Task Mapping ──────────────────────────────────────────────────

export async function mapResumeToTasks(userId: string, extractedSkills: string[]) {
  await executeUserWriteReturning(
    userId,
    `
    MATCH (u:User {id: $userId}), (t:Task)
    WHERE any(skill IN $extractedSkills WHERE toLower(t.title) CONTAINS toLower(skill))
    AND NOT (u)-[:COMPLETED]->(t)
    
    MERGE (u)-[r:COMPLETED]->(t)
    ON CREATE SET 
      r.completedAt = timestamp(),
      r.source = 'resume-mapping'
    
    WITH u, t
    
    // Unlock downstream
    OPTIONAL MATCH (next:Task)-[:DEPENDS_ON]->(t)
    WHERE ALL(dep IN [(next)-[:DEPENDS_ON]->(d) | d] WHERE (u)-[:COMPLETED]->(dep))
    FOREACH (n IN CASE WHEN next IS NOT NULL THEN [next] ELSE [] END |
      MERGE (u)-[:UNLOCKED]->(n)
    )
    `,
    { extractedSkills }
  );
}

// ─── Execution Velocity ─────────────────────────────────────────────────────

export async function getExecutionVelocity(userId: string) {
  const rows = await runUserQuery<{ velocity: number }>(
    userId,
    `
    MATCH (u:User {id: $userId})-[r:COMPLETED]->(:Task)
    WHERE r.completedAt > timestamp() - (7 * 24 * 60 * 60 * 1000)
    RETURN count(r) / 7.0 AS velocity
    `
  );
  return rows[0]?.velocity ?? 0;
}

// ─── User Progress (Aggregated) ─────────────────────────────────────────────

export async function getUserProgress(userId: string): Promise<UserProgress> {
  const rows = await runUserQuery<{
    completedTaskIds: string[];
    unlockedTaskIds: string[];
    inProgressTaskIds: string[];
    xp: number;
    streak: number;
    explorationStreak: number;
    tasksCompletedToday: number;
    totalCompletedTasks: number;
    totalTasks: number;
    weeklyCompletions: number;
  }>(
    userId,
    `
    MATCH (u:User {id: $userId})

    OPTIONAL MATCH (u)-[:COMPLETED]->(ct:Task)
    WITH u, collect(DISTINCT ct.id) AS completedTaskIds

    OPTIONAL MATCH (u)-[:UNLOCKED]->(ut:Task)
    WHERE NOT ut.id IN completedTaskIds
    WITH u, completedTaskIds, collect(DISTINCT ut.id) AS unlockedTaskIds

    OPTIONAL MATCH (u)-[:IN_PROGRESS]->(ipt:Task)
    WITH u, completedTaskIds, unlockedTaskIds, collect(DISTINCT ipt.id) AS inProgressTaskIds

    OPTIONAL MATCH (:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(allTask:Task)
    WITH u, completedTaskIds, unlockedTaskIds, inProgressTaskIds, count(DISTINCT allTask) AS totalTasks

    OPTIONAL MATCH (u)-[wr:COMPLETED]->(:Task)
    WHERE wr.completedAt > timestamp() - (7 * 24 * 60 * 60 * 1000)

    RETURN
      completedTaskIds,
      unlockedTaskIds,
      inProgressTaskIds,
      coalesce(u.xp, 0) AS xp,
      coalesce(u.streak, 0) AS streak,
      coalesce(u.explorationStreak, 0) AS explorationStreak,
      coalesce(u.tasksCompletedToday, 0) AS tasksCompletedToday,
      size(completedTaskIds) AS totalCompletedTasks,
      totalTasks,
      count(wr) AS weeklyCompletions
    `
  );

  const r = rows[0];
  if (!r) {
    return {
      completedTaskIds: [], unlockedTaskIds: [], inProgressTaskIds: [],
      xp: 0, streak: 0, explorationStreak: 0, tasksCompletedToday: 0,
      totalCompletedTasks: 0, totalTasks: 0, skillCompletionPercent: 0,
      executionVelocity: 0
    };
  }

  return {
    ...r,
    skillCompletionPercent: r.totalTasks > 0
      ? Math.round((r.totalCompletedTasks / r.totalTasks) * 100)
      : 0,
    executionVelocity: r.weeklyCompletions / 7
  };
}

// ─── Next Recommended Task ──────────────────────────────────────────────────

export async function getNextRecommendedTask(userId: string, skillId?: string) {
  const rows = await runUserQuery<{
    taskId: string;
    title: string;
    description: string;
    xpReward: number;
    priority: string;
    skillName: string;
  }>(
    userId,
    `
    MATCH (s:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
    WHERE ($skillId IS NULL OR s.id = $skillId)
      AND NOT (:User {id: $userId})-[:COMPLETED]->(t)
    
    // Prefer unlocked over locked
    OPTIONAL MATCH (:User {id: $userId})-[unlock:UNLOCKED]->(t)
    
    RETURN
      t.id AS taskId,
      t.title AS title,
      coalesce(t.description, '') AS description,
      coalesce(t.xpReward, 50) AS xpReward,
      coalesce(t.priority, 'medium') AS priority,
      s.name AS skillName
    ORDER BY
      CASE WHEN unlock IS NOT NULL THEN 0 ELSE 1 END ASC,
      CASE coalesce(t.priority, 'medium')
        WHEN 'high' THEN 0
        WHEN 'medium' THEN 1
        WHEN 'low' THEN 2
      END ASC,
      t.xpReward DESC
    LIMIT 1
    `,
    { skillId: skillId ?? null }
  );

  return rows[0] ?? null;
}

export async function getUserActiveTasks(userId: string) {
  const rows = await runUserQuery<{
    taskId: string;
    title: string;
    description: string;
    xpReward: number;
    duration: number;
    priority: string;
    status: string;
    skillName: string;
  }>(
    userId,
    `
      MATCH (s:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
      OPTIONAL MATCH (u:User {id: $userId})-[r:IN_PROGRESS]->(t)
      OPTIONAL MATCH (u:User {id: $userId})-[c:COMPLETED]->(t)
      OPTIONAL MATCH (u:User {id: $userId})-[unlock:UNLOCKED]->(t)
      
      WHERE r IS NOT NULL OR (c IS NULL AND (unlock IS NOT NULL OR NOT exists { (t)-[:DEPENDS_ON]->() }))
      
      WITH t, s, r, c, unlock,
           CASE 
             WHEN r IS NOT NULL THEN 'in_progress'
             WHEN c IS NOT NULL THEN 'completed'
             WHEN unlock IS NOT NULL THEN 'active'
             ELSE 'locked'
           END AS taskStatus,
           CASE
             WHEN r IS NOT NULL THEN 0
             WHEN unlock IS NOT NULL THEN 1
             ELSE 2
           END AS sortOrder
      
      RETURN 
        t.id AS taskId,
        t.title AS title,
        coalesce(t.description, '') AS description,
        coalesce(t.xpReward, 50) AS xpReward,
        coalesce(t.duration, 15) AS duration,
        coalesce(t.priority, 'medium') AS priority,
        taskStatus AS status,
        s.name AS skillName
      ORDER BY sortOrder ASC, t.priority DESC, t.xpReward DESC
      LIMIT 10
    `
  );

  return rows.map(row => ({
    id: row.taskId,
    title: row.title,
    description: row.description,
    status: row.status as "active" | "in_progress" | "completed" | "locked",
    xpReward: row.xpReward,
    duration: row.duration,
    priority: row.priority as "high" | "medium" | "low",
    skillName: row.skillName
  }));
}
