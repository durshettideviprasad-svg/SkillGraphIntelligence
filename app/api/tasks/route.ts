import { NextResponse } from "next/server";
import { withAuth, TaskCompletionSchema, TaskStartSchema } from "@/lib/api-validation";
import { getSkillBreakdown, getTaskDetail, markTaskComplete, startTask, getNextRecommendedTask, getUserActiveTasks } from "@/services/task.service";
import { syncLearningProgress } from "@/services/learning-path.service";

export const GET = withAuth(async (req, session) => {
  const { searchParams } = req.nextUrl;
  const skillId = searchParams.get("skillId");
  const taskId = searchParams.get("detail");
  const allTasks = searchParams.get("all") === "true";

  // Single task detail
  if (taskId) {
    const detail = await getTaskDetail(session.id, taskId);
    if (!detail) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task: detail });
  }

  // Get all active/in_progress tasks for user
  if (allTasks) {
    const tasks = await getUserActiveTasks(session.id);
    return NextResponse.json(tasks);
  }

  // Next recommended task
  if (searchParams.get("next") === "true") {
    const next = await getNextRecommendedTask(session.id, skillId ?? undefined);
    return NextResponse.json({ recommendation: next });
  }

  // Tasks for a skill
  if (skillId) {
    const tasks = await getSkillBreakdown(session.id, skillId);
    return NextResponse.json(tasks);
  }

  // Default: get next recommended task
  const next = await getNextRecommendedTask(session.id);
  return NextResponse.json(next ? [next] : []);
});

export const POST = withAuth(async (req, session) => {
  const body = await req.json();

  // Start task (IN_PROGRESS)
  if (body.status === "in_progress") {
    const parsed = TaskStartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload", details: parsed.error.format() }, { status: 400 });
    }
    await startTask(session.id, parsed.data.taskId);
    return NextResponse.json({ success: true, status: "in_progress" });
  }

  // Complete task
  const parsed = TaskCompletionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.format() }, { status: 400 });
  }

  const result = await markTaskComplete(session.id, parsed.data.taskId);
  await syncLearningProgress(session.id);
  return NextResponse.json(result);
});
