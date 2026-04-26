import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getLearningPath } from "@/services/learning-path.service";
import { getCareerPathScenario, getRecommendations, getSkillGapAnalysis } from "@/services/recommendation.service";
import { getUserSkills } from "@/services/skill.service";
import { getNextRecommendedTask } from "@/services/task.service";
import { getSettings, getUserProfile } from "@/services/user.service";
import type { MentorResponse } from "@/types/domain";

type MentorProvider = {
  provider: "gemini" | "openai" | "fallback";
  model: string;
  generate?: (prompt: string) => Promise<string | null>;
};

async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  return await Promise.race([
    work,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
    })
  ]);
}

function formatTimestamp() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function buildFallbackResponse(input: {
  question?: string;
  currentRole: string;
  targetRole: string;
  readiness: number;
  roleProgress: number;
  bridgeSkill: string;
  strengths: string[];
  ownedSkills: string[];
  missingSkills: string[];
  bridgeNarrative: string;
  nextStep: string;
  nextTaskTitle?: string;
  completedTodos: number;
  remainingTodos: number;
}) {
  const leverage = input.strengths.slice(0, 2).join(" and ") || "your current foundation";
  const ownedLine = input.ownedSkills.slice(0, 3).join(", ") || leverage;
  const missingLine = input.missingSkills.slice(0, 3).join(", ") || input.bridgeSkill;
  const taskLine = input.nextTaskTitle
    ? `The best immediate proof-of-work move is to start "${input.nextTaskTitle}" after you reinforce ${input.bridgeSkill}.`
    : `The most practical next move is to focus on ${input.nextStep}.`;

  if (input.question) {
    return `Moving from ${input.currentRole} toward ${input.targetRole} is realistic from your current graph. You're ${input.readiness}% ready overall and ${input.roleProgress}% through the role pathway. Your strongest leverage comes from ${ownedLine}, the main gaps are ${missingLine}, and the highest-impact bridge to close is ${input.bridgeSkill}. ${input.bridgeNarrative} You've completed ${input.completedTodos} tasks and have ${input.remainingTodos} left in this pathway. ${taskLine}`;
  }

  return `I've mapped your graph against ${input.targetRole}. You're ${input.readiness}% ready, ${input.roleProgress}% through the pathway, the most important bridge is ${input.bridgeSkill}, and ${taskLine.toLowerCase()}`;
}

function detectQuestionMode(question?: string) {
  const text = (question ?? "").toLowerCase();

  if (/(learning path|roadmap|step by step|plan|how do i get)/.test(text)) {
    return "roadmap";
  }

  if (/(what should i learn|what next|what more|next skill|suggest)/.test(text)) {
    return "recommendation";
  }

  if (/(salary|market|demand|outside world|industry)/.test(text)) {
    return "market";
  }

  return "general";
}

function resolveProvider(userGeminiKey?: string): MentorProvider {
  const geminiKey = userGeminiKey || process.env.GEMINI_API_KEY;

  if (geminiKey) {
    const gemini = new GoogleGenerativeAI(geminiKey);
    const model = "gemini-1.5-flash";

    return {
      provider: "gemini",
      model,
      generate: async (prompt: string) => {
        const result = await withTimeout(
          gemini.getGenerativeModel({ model }).generateContent(prompt),
          8000
        );
        return result.response.text().trim() || null;
      }
    };
  }

  if (process.env.OPENAI_API_KEY) {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const model = "gpt-4o-mini";

    return {
      provider: "openai",
      model,
      generate: async (prompt: string) => {
        const completion = await withTimeout(
          openai.chat.completions.create({
            model,
            temperature: 0.35,
            messages: [
              {
                role: "system",
                content:
                  "You are a graph-grounded AI career mentor. Use the supplied graph facts first, supplement with broader general knowledge when helpful, and stay concise."
              },
              {
                role: "user",
                content: prompt
              }
            ]
          }),
          8000
        );

        return completion.choices[0]?.message?.content?.trim() || null;
      }
    };
  }

  return {
    provider: "fallback",
    model: "graph-fallback"
  };
}

export async function getMentorResponse(userId: string, question?: string): Promise<MentorResponse> {
  const [settings, profile] = await Promise.all([
    getSettings(userId),
    getUserProfile(userId),
  ]);

  const explicitRoleId = settings.targetRole || undefined;

  const [gap, path, recommendations, nextTask, userSkills, careerScenario] = await Promise.all([
    getSkillGapAnalysis(userId, explicitRoleId),
    getLearningPath(userId, explicitRoleId).catch(() => null),
    getRecommendations(userId, explicitRoleId),
    getNextRecommendedTask(userId).catch(() => null),
    getUserSkills(userId).catch(() => []),
    getCareerPathScenario(userId, explicitRoleId)
  ]);
  const questionMode = detectQuestionMode(question);

  const targetRole = gap.targetRole || path?.targetRoleName || careerScenario.targetRole;
  const bridgeSkill = gap.priorityGaps[0]?.skillName ?? recommendations[0]?.skillName ?? path?.missingSkills[0] ?? "advanced modeling";
  const nextStep = recommendations[0]?.skillName ?? path?.missingSkills[0] ?? careerScenario.steps[0]?.roleName ?? bridgeSkill;
  const nextTaskTitle =
    nextTask && typeof nextTask === "object" && "title" in nextTask && typeof nextTask.title === "string"
      ? nextTask.title
      : undefined;
  const ownedSkills = userSkills.slice(0, 6).map((skill) => skill.name);
  const missingSkills = path?.missingSkills ?? gap.priorityGaps.map((item) => item.skillName);

  const fallback = buildFallbackResponse({
    question,
    currentRole: profile.role,
    targetRole,
    readiness: gap.readiness,
    roleProgress: path?.roleProgress ?? gap.readiness,
    bridgeSkill,
    strengths: gap.strengths,
    ownedSkills,
    missingSkills,
    bridgeNarrative: gap.bridgeNarrative,
    nextStep,
    nextTaskTitle,
    completedTodos: path?.completedTodos ?? 0,
    remainingTodos: path?.remainingTodos ?? 0
  });

  const provider = resolveProvider(settings.geminiApiKey);

  const prompt = `
You are SkillGraph AI's mentor. Answer using the user's graph first, then supplement with broader professional knowledge when useful.

Rules:
- Never invent current user skills, progress, or role status.
- If the question asks for a roadmap, produce an ordered plan from current strengths to target gaps.
- If the question asks what to learn next, prioritize by graph gaps, task momentum, and market demand.
- If the question needs broader knowledge outside the graph, you may add general advice and external best-practice knowledge, but keep graph facts explicit.
- Do not claim live browsing or real-time internet access.
- Keep the answer actionable, concise, and specific.

Question mode: ${questionMode}
User question: ${question ?? `How do I move from ${profile.role} toward ${targetRole}?`}

Graph facts:
- Current role: ${profile.role}
- Target role: ${targetRole}
- Overall readiness: ${gap.readiness}%
- Role pathway progress: ${path?.roleProgress ?? gap.readiness}%
- Completed pathway tasks: ${path?.completedTodos ?? 0}
- Remaining pathway tasks: ${path?.remainingTodos ?? 0}
- Strongest skills: ${ownedSkills.join(", ") || "none yet"}
- Verified strengths: ${gap.strengths.join(", ") || "none yet"}
- Missing skills: ${missingSkills.join(", ") || "none identified"}
- Priority gaps: ${gap.priorityGaps.map((item) => `${item.skillName} (${item.gapPercent}% gap)`).join(", ") || "none"}
- Bridge narrative: ${gap.bridgeNarrative}
- Recommended next skills: ${recommendations.map((item) => `${item.skillName} (${item.matchScore}% score)`).join(", ") || "none"}
- Career branches: ${careerScenario.steps.map((step) => `${step.roleName} (${Math.round(step.matchProbability)}% match)`).join(", ") || "none"}
- Next task: ${nextTaskTitle ?? "none"}

Return:
1. A direct answer to the user's question.
2. A short section called "In your graph".
3. A short section called "Next moves".
4. If broader knowledge helps, a short section called "Broader advice".
`.trim();

  let assistantContent = fallback;

  if (provider.generate) {
    try {
      const generated = await provider.generate(prompt);
      if (generated) {
        assistantContent = generated;
      }
    } catch {
      assistantContent = fallback;
    }
  }

  const now = formatTimestamp();

  return {
    messages: [
      {
        id: "mentor-user",
        role: "user",
        content: question ?? `How do I move from ${profile.role} toward ${targetRole}?`,
        timestamp: now
      },
      {
        id: "mentor-assistant",
        role: "assistant",
        content: assistantContent,
        timestamp: now
      }
    ],
    highlightedSkills: [bridgeSkill, recommendations[0]?.skillName, recommendations[1]?.skillName].filter(Boolean) as string[],
    bridgeGap: bridgeSkill,
    nextStep,
    proactiveTip: nextTaskTitle
      ? `Your graph momentum suggests "${nextTaskTitle}" is the highest-leverage next action.`
      : recommendations[0]
        ? `${recommendations[0].skillName} is the cleanest next unlock against your current target role.`
        : "Consolidate adjacent skills before branching further.",
    confidenceScore: Math.min(99, Math.round(gap.readiness + 12)),
    readiness: gap.readiness,
    targetRole,
    semanticMatch: recommendations[0] ? "High Resonance" : "Stable Alignment",
    provider: provider.provider,
    model: provider.model,
    generatedFromGraph: true,
    suggestedActions: [
      `Study ${bridgeSkill}`,
      nextTaskTitle ? `Start ${nextTaskTitle}` : `Prioritize ${nextStep}`,
      `Review ${targetRole} path`
    ],
    taskRecommendation:
      nextTask && typeof nextTask === "object" && "id" in nextTask && typeof nextTask.id === "string"
        ? {
            id: nextTask.id,
            reason: nextTaskTitle
              ? `Start ${nextTaskTitle} to convert your current graph momentum into visible progress.`
              : `Complete the next recommended task to accelerate toward ${targetRole}.`
          }
        : undefined
  };
}
