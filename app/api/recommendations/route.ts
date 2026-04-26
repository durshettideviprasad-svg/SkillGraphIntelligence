import { NextRequest, NextResponse } from "next/server";
import { getRecommendations, getSkillGapAnalysis } from "@/services/recommendation.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (request: NextRequest, session) => {
  const { searchParams } = new URL(request.url);
  const targetRole = searchParams.get("targetRole") ?? undefined;
  const [gapAnalysis, recommendations] = await Promise.all([
    getSkillGapAnalysis(session.id, targetRole),
    getRecommendations(session.id, targetRole)
  ]);

  return NextResponse.json({ gapAnalysis, recommendations });
});
