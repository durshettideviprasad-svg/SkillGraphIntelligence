import { loadLocalEnv } from "@/scripts/_load-env";
import { verifyConnection } from "@/lib/neo4j";
import { getSkillGapAnalysis, getRecommendations } from "@/services/recommendation.service";
import { getLearningPath, syncLearningProgress } from "@/services/learning-path.service";
import { getMentorResponse } from "@/services/mentor.service";
import { getUserSkills } from "@/services/skill.service";

loadLocalEnv();

const userId = "alex-rivera";
const roleId = process.env.DEFAULT_TARGET_ROLE ?? "senior-ai-engineer";

async function main() {
  const connection = await verifyConnection();
  await syncLearningProgress(userId, roleId);

  const [gap, recommendations, path, mentor, skills] = await Promise.all([
    getSkillGapAnalysis(userId, roleId),
    getRecommendations(userId, roleId),
    getLearningPath(userId, roleId),
    getMentorResponse(userId, "What should I learn next to become a stronger senior AI engineer?"),
    getUserSkills(userId)
  ]);

  console.log(JSON.stringify({
    connection,
    gap: {
      targetRole: gap.targetRole,
      readiness: gap.readiness,
      missingSkills: gap.missingSkills,
      bridgeGap: gap.priorityGaps[0]?.skillName ?? null
    },
    path: path ? {
      targetRole: path.targetRoleName,
      roleProgress: path.roleProgress,
      todoProgress: path.todoProgress,
      completedTodos: path.completedTodos,
      remainingTodos: path.remainingTodos,
      roleCompleted: path.roleCompleted,
      topMissingSkill: path.missingSkills[0] ?? null
    } : null,
    recommendations: recommendations.slice(0, 3).map((item) => ({
      skill: item.skillName,
      matchScore: item.matchScore,
      estimatedLift: item.estimatedLift
    })),
    mentor: {
      provider: mentor.provider,
      model: mentor.model,
      targetRole: mentor.targetRole,
      bridgeGap: mentor.bridgeGap,
      nextStep: mentor.nextStep,
      messagePreview: mentor.messages[1]?.content?.slice(0, 220) ?? ""
    },
    skillCount: skills.length
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
