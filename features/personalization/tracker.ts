import { executeUserWrite, runUserQuery } from "@/lib/db";
import type { PersonalizationProfile } from "@/types/domain";

/**
 * Personalization tracker with time decay.
 * Interaction weight = interactionScore * timeDecay
 * Old interactions decay exponentially so recent behavior dominates.
 */

const DECAY_HALF_LIFE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function calculateDecay(timestampMs: number): number {
  const ageMs = Date.now() - timestampMs;
  return Math.pow(0.5, ageMs / DECAY_HALF_LIFE_MS);
}

const ACTION_WEIGHTS: Record<string, number> = {
  view: 1,
  click: 3,
  expand: 5,
  hover: 0.5
};

export async function trackInteraction(
  userId: string,
  nodeId: string,
  action: string,
  durationMs?: number
) {
  const baseWeight = ACTION_WEIGHTS[action] ?? 1;
  const durationBonus = durationMs ? Math.min(durationMs / 10000, 2) : 0;
  const score = baseWeight + durationBonus;

  await executeUserWrite(
    userId,
    `
    MATCH (u:User {id: $userId})
    MERGE (u)-[i:INTERACTED_WITH]->(n {id: $nodeId})
    ON CREATE SET
      i.totalScore = $score,
      i.count = 1,
      i.firstAt = timestamp(),
      i.lastAt = timestamp()
    ON MATCH SET
      i.totalScore = i.totalScore + $score,
      i.count = i.count + 1,
      i.lastAt = timestamp()
    `,
    { nodeId, score }
  );
}

export async function getPersonalizationProfile(userId: string): Promise<PersonalizationProfile> {
  const rows = await runUserQuery<{
    skillId: string;
    skillName: string;
    totalScore: number;
    count: number;
    lastAt: number;
    category: string;
  }>(
    userId,
    `
    MATCH (u:User {id: $userId})-[i:INTERACTED_WITH]->(s:Skill)
    RETURN
      s.id AS skillId,
      s.name AS skillName,
      i.totalScore AS totalScore,
      i.count AS count,
      i.lastAt AS lastAt,
      coalesce(s.category, 'General') AS category
    ORDER BY i.lastAt DESC
    LIMIT 20
    `
  );

  // Apply time decay
  const scored = rows.map(r => ({
    skillId: r.skillId,
    skillName: r.skillName,
    score: Math.round(r.totalScore * calculateDecay(r.lastAt) * 100) / 100,
    category: r.category
  }));

  scored.sort((a, b) => b.score - a.score);

  // Count category frequency
  const categoryCount = new Map<string, number>();
  for (const item of scored) {
    categoryCount.set(item.category, (categoryCount.get(item.category) ?? 0) + item.score);
  }

  const preferredCategories = Array.from(categoryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  return {
    topViewedSkills: scored.slice(0, 5),
    interactionCount: rows.reduce((sum, r) => sum + r.count, 0),
    preferredCategories,
    lastActive: rows[0]?.lastAt ?? 0
  };
}

export async function getPersonalizedRecommendations(userId: string) {
  const profile = await getPersonalizationProfile(userId);
  const topCategories = profile.preferredCategories;

  if (!topCategories.length) return [];

  const rows = await runUserQuery<{
    skillId: string;
    skillName: string;
    demandScore: number;
    category: string;
    reason: string;
  }>(
    userId,
    `
    MATCH (s:Skill)
    WHERE s.category IN $categories
    AND NOT (:User {id: $userId})-[:HAS_SKILL]->(s)
    RETURN
      s.id AS skillId,
      s.name AS skillName,
      coalesce(s.demandScore, 0) AS demandScore,
      s.category AS category,
      'Based on your exploration patterns in ' + s.category AS reason
    ORDER BY s.demandScore DESC
    LIMIT 5
    `,
    { categories: topCategories }
  );

  return rows;
}
