import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSettings } from "@/services/user.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (_req: NextRequest, session) => {
  const settings = await getSettings(session.id);
  return NextResponse.json({
    settings: {
      ...settings,
      hasGeminiApiKey: Boolean(settings.geminiApiKey),
      geminiApiKey: ""
    }
  });
});

export const PUT = withAuth(async (req: NextRequest, session) => {
  const body = await req.json();
  const current = await getSettings(session.id);
  const incoming = body.settings ?? {};
  const nextSettings =
    typeof incoming.geminiApiKey === "string" && incoming.geminiApiKey.trim() === ""
      ? { ...incoming, geminiApiKey: current.geminiApiKey }
      : incoming;
  const settings = await updateSettings(nextSettings, session.id);
  return NextResponse.json({ settings });
});
