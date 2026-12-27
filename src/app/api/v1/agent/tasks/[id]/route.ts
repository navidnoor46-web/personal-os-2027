import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, jsonError, logAgentActivity } from "@/lib/agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  timeframe: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "MUST_DO"]).optional(),
  visibility: z.enum(["SHARED", "PRIVATE"]).optional(),
  isCompleted: z.boolean().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  waitingFor: z.string().trim().max(120).nullable().optional(),
  followUpNow: z.boolean().optional(),
});

/** PATCH /api/v1/agent/tasks/[id] — ویرایش/تیک کار توسط ایجنت */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateAgent(request, "tasks:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;
  const { id } = await params;

  const task = await prisma.task.findFirst({
    where: { id, OR: [{ userId: ctx.user.id }, { visibility: "SHARED" }] },
  });
  if (!task) return jsonError(404, "task_not_found", "کار پیدا نشد یا دسترسی ندارید");

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");
  const data = parsed.data;

  const updated = await prisma.task.update({
    where: { id },
    data: {
      title: data.title ?? task.title,
      notes: data.notes !== undefined ? data.notes : task.notes,
      timeframe: data.timeframe ?? task.timeframe,
      priority: data.priority ?? task.priority,
      visibility: data.visibility ?? task.visibility,
      isCompleted: data.isCompleted ?? task.isCompleted,
      completedAt:
        data.isCompleted === undefined
          ? task.completedAt
          : data.isCompleted
            ? new Date()
            : null,
      dueDate: data.dueDate !== undefined ? (data.dueDate ? new Date(data.dueDate) : null) : task.dueDate,
      waitingFor: data.waitingFor !== undefined ? data.waitingFor : task.waitingFor,
      lastFollowUp: data.followUpNow ? new Date() : task.lastFollowUp,
    },
  });

  await logAgentActivity(
    ctx,
    data.isCompleted ? "task.completed" : "task.updated",
    data.isCompleted
      ? `🤖 ایجنت «${ctx.agentName}» کار «${updated.title}» را انجام‌شده علامت زد`
      : `🤖 ایجنت «${ctx.agentName}» کار «${updated.title}» را ویرایش کرد`,
    "Task",
    id,
  );

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    timeframe: updated.timeframe,
    priority: updated.priority,
    isCompleted: updated.isCompleted,
    waitingFor: updated.waitingFor,
    lastFollowUp: updated.lastFollowUp?.toISOString() ?? null,
    projectId: updated.projectId,
  });
}
