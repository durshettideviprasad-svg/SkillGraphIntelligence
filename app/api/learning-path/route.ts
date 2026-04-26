import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/api-validation";
import {
  getLearningPath,
  getAllRoles,
  getUserInterestedRoles,
  setInterestedRole,
  removeInterestedRole,
  getSkillBasedTodos,
  syncLearningProgress
} from "@/services/learning-path.service";
import { markTaskComplete, startTask } from "@/services/task.service";

export const GET = withAuth(async (req, session) => {
  const { searchParams } = new URL(req.url);
  const roleId = searchParams.get("roleId");
  const allRoles = searchParams.get("allRoles") === "true";
  const myRoles = searchParams.get("myRoles") === "true";
  const skillId = searchParams.get("skillId");

  if (allRoles) {
    const roles = await getAllRoles();
    return NextResponse.json({ roles });
  }

  if (myRoles) {
    const roles = await getUserInterestedRoles(session.id);
    return NextResponse.json({ roles });
  }

  // Get todos for a specific skill
  if (skillId) {
    const todos = await getSkillBasedTodos(session.id, skillId);
    return NextResponse.json({ todos });
  }

  if (roleId) {
    const path = await getLearningPath(session.id, roleId);
    return NextResponse.json({ path });
  }

  const defaultPath = await getLearningPath(session.id, "senior-ai-engineer");
  return NextResponse.json({ path: defaultPath });
});

export const POST = withAuth(async (req, session) => {
  const body = await req.json();
  const { roleId, action, taskId } = body;

  if (action === "add" && roleId) {
    await setInterestedRole(session.id, roleId);
    return NextResponse.json({ success: true, message: "Role added to interests" });
  }

  if (action === "remove" && roleId) {
    await removeInterestedRole(session.id, roleId);
    return NextResponse.json({ success: true, message: "Role removed from interests" });
  }

  if (action === "startTask" && taskId) {
    await startTask(session.id, taskId);
    const path = roleId ? await getLearningPath(session.id, roleId) : null;
    return NextResponse.json({ success: true, message: "Task started", path });
  }

  if (action === "completeTask" && taskId) {
    const result = await markTaskComplete(session.id, taskId);

    await syncLearningProgress(session.id, roleId);
    const path = roleId ? await getLearningPath(session.id, roleId) : null;

    return NextResponse.json({ ...result, path });
  }

  return NextResponse.json({ error: "Invalid action or missing parameters" }, { status: 400 });
});
