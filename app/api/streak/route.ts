import { NextResponse } from "next/server";
import { getStreakData, useStreakFreeze } from "@/services/streak.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (_req, session) => {
  const streak = await getStreakData(session.id);
  return NextResponse.json({ streak });
});

export const POST = withAuth(async (req, session) => {
  const body = await req.json();

  if (body.action === "freeze") {
    const used = await useStreakFreeze(session.id);
    return NextResponse.json({ success: used, message: used ? "Streak freeze applied!" : "No freezes available." });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
});
