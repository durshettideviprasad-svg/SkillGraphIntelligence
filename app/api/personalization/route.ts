import { NextResponse } from "next/server";
import { withAuth, PersonalizationEventSchema } from "@/lib/api-validation";
import { trackInteraction, getPersonalizedRecommendations } from "@/features/personalization/tracker";

export const GET = withAuth(async (_req, session) => {
  const recommendations = await getPersonalizedRecommendations(session.id);
  return NextResponse.json({ recommendations });
});

export const POST = withAuth(async (_req, session, body) => {
  await trackInteraction(session.id, body.nodeId, body.action, body.durationMs);
  return NextResponse.json({ tracked: true });
}, PersonalizationEventSchema);
