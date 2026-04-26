import { NextRequest, NextResponse } from "next/server";
import { getCareerPathScenario } from "@/services/recommendation.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (request: NextRequest, session) => {
  const { searchParams } = new URL(request.url);
  const targetRole = searchParams.get("targetRole") ?? undefined;
  const scenario = await getCareerPathScenario(session.id, targetRole);
  return NextResponse.json({ scenario });
});
