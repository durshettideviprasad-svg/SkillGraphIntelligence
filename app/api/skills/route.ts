import { NextRequest, NextResponse } from "next/server";
import { withAuth, TaskCompletionSchema } from "@/lib/api-validation";
import { getClusterContext, getHeatmap, getKnowledgeGraph, searchSkills, getAllSkills, getUserSkills, addUserSkill, removeUserSkill, updateSkillProficiency } from "@/services/skill.service";

export const GET = withAuth(async (req, session) => {
  const { searchParams } = req.nextUrl;
  const focusSkillId = searchParams.get("focus") || undefined;
  const query = searchParams.get("query");
  const contextSkillId = searchParams.get("skillId");
  const includeHeatmap = searchParams.get("heatmap") === "true";
  const userSkillsOnly = searchParams.get("mine") === "true";
  const allSkills = searchParams.get("all") === "true";

  if (allSkills) {
    const skills = await getAllSkills();
    return NextResponse.json({ skills });
  }

  if (userSkillsOnly) {
    const skills = await getUserSkills(session.id);
    return NextResponse.json({ skills });
  }

  if (query) {
    const results = await searchSkills(query);
    return NextResponse.json({ results });
  }

  if (contextSkillId) {
    const context = await getClusterContext(contextSkillId, session.id);
    return NextResponse.json({ context });
  }

  if (includeHeatmap) {
    const heatmap = await getHeatmap(session.id);
    return NextResponse.json({ heatmap });
  }

  const data = await getKnowledgeGraph(session.id, focusSkillId);
  return NextResponse.json(data);
});

export const POST = withAuth(async (req, session) => {
  const body = await req.json();
  const { skillId, proficiency = 0.5 } = body;

  if (!skillId) {
    return NextResponse.json({ error: "skillId is required" }, { status: 400 });
  }

  await addUserSkill(session.id, skillId, proficiency);
  return NextResponse.json({ success: true, skillId, proficiency });
});

export const PUT = withAuth(async (req, session) => {
  const body = await req.json();
  const { skillId, proficiency } = body;

  if (!skillId || proficiency === undefined) {
    return NextResponse.json({ error: "skillId and proficiency are required" }, { status: 400 });
  }

  await updateSkillProficiency(session.id, skillId, proficiency);
  return NextResponse.json({ success: true });
});

export const DELETE = withAuth(async (req, session) => {
  const body = await req.json();
  const { skillId } = body;

  if (!skillId) {
    return NextResponse.json({ error: "skillId is required" }, { status: 400 });
  }

  await removeUserSkill(session.id, skillId);
  return NextResponse.json({ success: true });
});