import { NextRequest, NextResponse } from "next/server";
import { getMentorResponse } from "@/services/mentor.service";
import { withAuth } from "@/lib/api-validation";

export const GET = withAuth(async (_req: NextRequest, session) => {
  const mentor = await getMentorResponse(session.id);
  return NextResponse.json({ mentor });
});

export const POST = withAuth(async (req: NextRequest, session) => {
  const body = await req.json();
  const question = body.question as string | undefined;
  const mentor = await getMentorResponse(session.id, question);
  return NextResponse.json({ mentor });
});
