import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, dispatchWebhooks, jsonError, logAgentActivity } from "@/lib/agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(1000).optional(),
  timeframe: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).default("DAILY"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "MUST_DO"]).default("NORMAL"),
  visibility: z.enum(["SHARED", "PRIVATE"]).default("SHARED"),
  dueDate: z.string().datetime().optional(),
  waitingFor: z.string().trim().max(120).optional(),
  projectId: z.string().optional(),
});

/** POST /api/v1/agent/tasks — ساخت کار توسط ایجنت */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request, "tasks:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");
  const data = parsed.data;

  let projectId: string | null = null;
  if (data.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, OR: [{ userId: ctx.user.id }, { visibility: "SHARED" }] },
      select: { id: true },
    });
    if (!project) return jsonError(404, "project_not_found", "پروژه پیدا نشد یا دسترسی ندارید");
    projectId = project.id;
  }

  const task = await prisma.task.create({
    data: {
      title: data.title,
      notes: data.notes ?? null,
      timeframe: data.timeframe,
      priority: data.priority,
      visibility: data.visibility,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      waitingFor: data.waitingFor ?? null,
      lastFollowUp: data.waitingFor ? new Date() : null,
      projectId,
      userId: ctx.user.id,
    },
  });

  await logAgentActivity(
    ctx,
    "task.created",
    `🤖 ایجنت «${ctx.agentName}» کار «${task.title}» را ساخت${task.priority === "MUST_DO" ? " (MUST_DO ⚠️)" : ""}`,
    "Task",
    task.id,
  );
  if (task.priority === "MUST_DO") {
    await dispatchWebhooks(ctx.user.id, "task.must_do_due", {
      taskId: task.id,
      title: task.title,
      timeframe: task.timeframe,
      dueDate: task.dueDate?.toISOString() ?? null,
      createdByAgent: ctx.agentName,
    });
  }

  return NextResponse.json(
    {
      id: task.id,
      title: task.title,
      timeframe: task.timeframe,
      priority: task.priority,
      visibility: task.visibility,
      projectId: task.projectId,
    },
    { status: 201 },
  );
}
