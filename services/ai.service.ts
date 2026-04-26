import { GoogleGenerativeAI } from "@google/generative-ai";
import { getCareerPathScenario, getRecommendations, getSkillGapAnalysis } from "@/services/recommendation.service";
import { runUserQuery } from "@/lib/db";
import { getUserSkills } from "@/services/skill.service";
import type { MentorResponse } from "@/types/domain";

const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

// ─── AI Context Persistence ─────────────────────────────────────────────────
// Stores the last AI recommendation context in Neo4j so the mentor is stateful.

export async function persistMentorContext(
  userId: string,
  context: { lastTaskId?: string; lastSkillFocus?: string; lastRecommendation?: string }
) {
  const { executeUserWrite } = await import("@/lib/db");
  await executeUserWrite(
    userId,
    `
      MATCH (u:User {id: $userId})
      MERGE (u)-[:LAST_CONTEXT]->(ctx:MentorContext {userId: $userId})
      SET
        ctx.lastTaskId = $lastTaskId,
        ctx.lastSkillFocus = $lastSkillFocus,
        ctx.lastRecommendation = $lastRecommendation,
        ctx.updatedAt = timestamp()
    `,
    {
      lastTaskId: context.lastTaskId ?? null,
      lastSkillFocus: context.lastSkillFocus ?? null,
      lastRecommendation: context.lastRecommendation ?? null
    }
  );
}

async function getMentorContextFromDb(userId: string) {
  const rows = await runUserQuery<{
    lastTaskId: string | null;
    lastSkillFocus: string | null;
    lastRecommendation: string | null;
  }>(
    userId,
    `
      OPTIONAL MATCH (:User {id: $userId})-[:LAST_CONTEXT]->(ctx:MentorContext)
      RETURN
        ctx.lastTaskId AS lastTaskId,
        ctx.lastSkillFocus AS lastSkillFocus,
        ctx.lastRecommendation AS lastRecommendation
    `
  );
  return rows[0] ?? { lastTaskId: null, lastSkillFocus: null, lastRecommendation: null };
}

// ─── Structured Mentor Advice ───────────────────────────────────────────────
// Returns structured JSON with real task IDs from the user's graph.

interface StructuredAdvice {
  nextTaskId: string;
  nextTaskTitle: string;
  reason: string;
  relatedSkills: string[];
  isSoftLocked: boolean;
  priority: "high" | "medium" | "low";
}

async function getNextActionableTask(userId: string, skillFocus?: string): Promise<StructuredAdvice | null> {
  // Query for the best next task: active, not completed, not the last recommendation
  const previousCtx = await getMentorContextFromDb(userId);

  const rows = await runUserQuery<{
    taskId: string;
    title: string;
    description: string;
    xpReward: number;
    priority: string;
    isUnlocked: boolean;
    skillName: string;
    relatedSkills: string[];
  }>(
    userId,
    `
      MATCH (s:Skill)-[:HAS_PATH]->(:LearningPath)-[:HAS_TASK]->(t:Task)
      ${skillFocus ? "WHERE s.id = $skillFocus" : ""}
      
      // Exclude completed tasks — CRITICAL: AI must never recommend completed tasks
      WHERE NOT (:User {id: $userId})-[:COMPLETED]->(t)
      
      // Exclude last recommended task to avoid repetition
      ${previousCtx.lastTaskId ? "AND t.id <> $lastTaskId" : ""}

      OPTIONAL MATCH (:User {id: $userId})-[unlock:UNLOCKED]->(t)
      OPTIONAL MATCH (t)-[:DEPENDS_ON]->(dep:Task)
      WHERE NOT (:User {id: $userId})-[:COMPLETED]->(dep)
      
      WITH t, s, unlock,
           count(dep) = 0 OR unlock IS NOT NULL AS isUnlocked,
           count(dep) AS unmetDeps

      OPTIONAL MATCH (s)-[:RELATED_TO]-(related:Skill)

      RETURN
        t.id AS taskId,
        t.title AS title,
        t.description AS description,
        coalesce(t.xpReward, 50) AS xpReward,
        coalesce(t.priority, 'medium') AS priority,
        isUnlocked,
        s.name AS skillName,
        collect(DISTINCT related.name)[..3] AS relatedSkills
      ORDER BY
        CASE WHEN isUnlocked THEN 0 ELSE 1 END ASC,
        CASE coalesce(t.priority, 'medium')
          WHEN 'high' THEN 0
          WHEN 'medium' THEN 1
          WHEN 'low' THEN 2
        END ASC,
        coalesce(t.xpReward, 50) DESC
      LIMIT 1
    `,
    {
      skillFocus: skillFocus ?? null,
      lastTaskId: previousCtx.lastTaskId ?? null
    }
  );

  if (!rows.length) return null;

  const row = rows[0];
  return {
    nextTaskId: row.taskId,
    nextTaskTitle: row.title,
    reason: `${row.title} is the highest-priority unlocked task in ${row.skillName}. Completing it will advance your ${row.skillName} proficiency and unlock downstream tasks.`,
    relatedSkills: row.relatedSkills,
    isSoftLocked: !row.isUnlocked,
    priority: row.priority as "high" | "medium" | "low"
  };
}

// ─── Fallback Response Builder ──────────────────────────────────────────────

function buildFallbackResponse(
  question: string | undefined,
  gap: Awaited<ReturnType<typeof getSkillGapAnalysis>>,
  path: Awaited<ReturnType<typeof getCareerPathScenario>>,
  recommendations: Awaited<ReturnType<typeof getRecommendations>>
) {
  const bridgeSkill = gap.priorityGaps[0]?.skillName ?? "advanced modeling";
  const nextStep = recommendations[0]?.skillName ?? bridgeSkill;

  const content = question
    ? `Transitioning toward ${path.targetRole} is realistic from your current graph. Your strongest leverage comes from ${gap.strengths.slice(0, 2).join(" and ") || "your current foundation"}, and the most urgent bridge is ${bridgeSkill}.`
    : `I've mapped your current graph against ${path.targetRole}. You're ${gap.readiness}% ready, and the fastest acceleration comes from ${bridgeSkill}.`;

  return {
    content: `${content} ${gap.bridgeNarrative}`,
    bridgeSkill,
    nextStep
  };
}

// ─── Main Mentor Response ───────────────────────────────────────────────────

export async function getMentorResponse(userId: string, question?: string): Promise<MentorResponse> {
  const [gap, path, recommendations, nextTask, userSkills] = await Promise.all([
    getSkillGapAnalysis(userId),
    getCareerPathScenario(userId),
    getRecommendations(userId),
    getNextActionableTask(userId),
    getUserSkills(userId)
  ]);

  const userSkillsList = userSkills.map(s => `${s.name} (${Math.round((s.proficiency ?? 0) * 100)}% proficiency)`).join(", ") || "No skills tracked yet";

  const fallback = buildFallbackResponse(question, gap, path, recommendations);
  let assistantContent = fallback.content;

  if (genAI) {
    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      
      const rolesQuery = `
        MATCH (r:JobRole)
        RETURN r.id AS id, r.name AS name, 
               [(r)-[:REQUIRES]->(s:Skill) | s.name][..10] AS requiredSkills,
               coalesce(r.description, '') AS description
        ORDER BY r.marketPercentile DESC
        LIMIT 10
      `;
      const { runQuery } = await import("@/lib/neo4j");
      const rolesData = await runQuery<{
        id: string; name: string; requiredSkills: string[]; description: string;
      }>(rolesQuery);

      const rolesInfo = rolesData.map(r => 
        `${r.name}: requires [${r.requiredSkills.join(", ")}] - ${r.description}`
      ).join("\n");

      const prompt = `
        You are a personal AI career mentor helping a user progress in their tech career.
        
        USER'S QUESTION: ${question ?? "What should I focus on next to advance my career?"}
        
        USER'S CURRENT SKILLS (from their skill graph):
        ${userSkillsList}
        
        AVAILABLE CAREER ROLES AND REQUIREMENTS:
        ${rolesInfo}
        
        USER'S CURRENT STATUS:
        - Current readiness for target role: ${gap.readiness}%
        - Target role: ${gap.targetRole}
        - Your strengths: ${gap.strengths.join(", ") || "None identified yet"}
        - Priority gaps to fill: ${gap.priorityGaps.map(g => g.skillName).join(", ") || "None"}
        - Missing skills count: ${gap.missingSkills}
        - Estimated time to reach target: ${gap.estimatedWeeks} weeks
        
        ${nextTask ? `Recommended next task: ${nextTask.nextTaskTitle}\nWhy: ${nextTask.reason}` : "No specific task recommended"}
        
        INSTRUCTIONS:
        1. First, greet the user warmly and acknowledge their question
        2. Analyze their current skills and show how they map to available roles
        3. Provide specific, actionable career advice based on their skills
        4. If they ask about transitioning to a specific role, analyze their compatibility
        5. Suggest concrete next steps - specific skills to learn or tasks to complete
        6. Reference market demand and salary growth when relevant
        7. Keep the response conversational but informative - like a real mentor would talk
        
        If the question is vague, ask a clarifying question to understand their career goals better.
      `;
      
      const result = await model.generateContent(prompt);
      const response = result.response;
      assistantContent = response.text() || assistantContent;
    } catch (e) {
      console.error("AI Mentor error:", e);
      assistantContent = fallback.content;
    }
  }

  // Persist context for statefulness
  if (nextTask) {
    await persistMentorContext(userId, {
      lastTaskId: nextTask.nextTaskId,
      lastSkillFocus: nextTask.relatedSkills[0],
      lastRecommendation: assistantContent.slice(0, 500)
    });
  }

  const now = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  return {
    messages: [
      {
        id: "mentor-user",
        role: "user",
        content: question ?? `What are my career options given my current skills?`,
        timestamp: now
      },
      {
        id: "mentor-assistant",
        role: "assistant",
        content: assistantContent,
        timestamp: now
      }
    ],
    highlightedSkills: [
      gap.priorityGaps[0]?.skillName,
      recommendations[0]?.skillName,
      recommendations[1]?.skillName
    ].filter(Boolean) as string[],
    bridgeGap: fallback.bridgeSkill,
    nextStep: fallback.nextStep,
    confidenceScore: Math.min(99.4, gap.readiness + 14.2),
    readiness: gap.readiness,
    targetRole: gap.targetRole,
    semanticMatch: recommendations[0] ? "High Resonance" : "Stable Alignment",
    proactiveTip: recommendations[0]
      ? `Your current projects suggest ${recommendations[0].skillName} is the highest-return unlock right now.`
      : "Keep consolidating your strongest adjacent skills before branching further.",
    taskRecommendation: nextTask
      ? { id: nextTask.nextTaskId, reason: nextTask.reason }
      : { id: "", reason: "All available tasks are complete. Explore new skill paths!" }
  };
}
