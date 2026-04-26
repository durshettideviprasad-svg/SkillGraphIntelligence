import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api-validation";
import { executeUserWriteReturning } from "@/lib/db";

export const POST = withAuth(async (req, session) => {
  const body = await req.json();
  const { nodeId } = body;

  if (!nodeId) {
    return NextResponse.json({ error: "nodeId is required" }, { status: 400 });
  }

  // Atomic exploration streak logic:
  // Increment daily count; credit exploration streak when threshold (5 nodes) hit
  const rows = await executeUserWriteReturning<{
    count: number;
    streak: number;
  }>(
    session.id,
    `
    MATCH (u:User {id: $userId})
    SET u.explorationCountToday = coalesce(u.explorationCountToday, 0) + 1,
        u.lastExplorationAt = timestamp()

    WITH u
    SET u.explorationStreak = CASE
      WHEN u.explorationCountToday = 5 THEN coalesce(u.explorationStreak, 0) + 1
      ELSE coalesce(u.explorationStreak, 0)
    END

    RETURN
      u.explorationCountToday AS count,
      u.explorationStreak AS streak
    `,
    { nodeId }
  );

  const { count, streak } = rows[0] ?? { count: 0, streak: 0 };
  return NextResponse.json({ success: true, count, streak });
});
