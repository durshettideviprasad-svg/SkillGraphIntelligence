import { NextRequest, NextResponse } from "next/server";
import { commitResumeExtraction, getLatestResumeExtraction, parseResumeUpload } from "@/services/resume.service";
import { withAuth, ResumeCommitSchema } from "@/lib/api-validation";

export const GET = withAuth(async (req, session) => {
  const extraction = await getLatestResumeExtraction(session.id);
  return NextResponse.json({ extraction });
});

export const POST = withAuth(async (req, session) => {
  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file upload." }, { status: 400 });
  }

  const extraction = await parseResumeUpload(session.id, {
    name: file.name,
    type: file.type,
    buffer: Buffer.from(await file.arrayBuffer())
  });

  return NextResponse.json({ extraction });
});

export const PUT = withAuth(async (req, session, body) => {
  const { uploadId, selectedSkillIds } = body;

  const committed = await commitResumeExtraction(session.id, uploadId, selectedSkillIds);
  return NextResponse.json({ committed });
}, ResumeCommitSchema);
