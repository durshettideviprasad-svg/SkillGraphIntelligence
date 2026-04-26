import { NextResponse } from "next/server";
import { getAnalyticsSnapshot } from "@/services/recommendation.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (req, session) => {
  const analytics = await getAnalyticsSnapshot(session.id);
  return NextResponse.json({ analytics });
});
