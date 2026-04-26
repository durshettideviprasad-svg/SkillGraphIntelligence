import { NextResponse } from "next/server";
import { getDashboardSummary, getSystemHealth } from "@/services/user.service";
import { withAuth } from "@/lib/api-validation";
import { checkAndResetDaily } from "@/services/streak.service";

/**
 * Aggregated dashboard endpoint — ONE query instead of 5+.
 * Also triggers daily streak reset check on each request.
 */
export const GET = withAuth(async (_req, session) => {
  // Check and reset daily counters (timezone-aware)
  await checkAndResetDaily(session.id);

  const [summary, health] = await Promise.all([
    getDashboardSummary(session.id),
    getSystemHealth()
  ]);

  return NextResponse.json({
    ...summary,
    health
  });
});
