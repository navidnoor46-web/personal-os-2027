import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, dispatchWebhooks, jsonError, logAgentActivity } from "@/lib/agent";
import { projectProgress } from "@/lib/projects";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  isCompleted: z.boolean().default(true),
  note: z.string().trim().max(1000).optional(),
});

/** PATCH /api/v1/agent/steps/[id] — تیک زدن قدم توسط ایجنت */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateAgent(request, "projects:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;
  const { id } = await params;

  const step = await prisma.projectStep.findFirst({
    where: {
      id,
      project: { OR: [{ userId: ctx.user.id }, { visibility: "SHARED" }] },
    },
    include: { project: { select: { id: true, title: true } } },
  });
  if (!step) return jsonError(404, "step_not_found", "قدم پیدا نشد یا دسترسی ندارید");

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");
  const { isCompleted, note } = parsed.data;

  const updated = await prisma.projectStep.update({
    where: { id },
    data: {
      isCompleted,
      completedAt: isCompleted ? new Date() : null,
      completedByAgent: isCompleted ? ctx.agentName : null,
      completionNote: note ?? step.completionNote,
    },
  });

  const steps = await prisma.projectStep.findMany({ where: { projectId: step.project.id } });
  const progress = projectProgress(steps);

  await logAgentActivity(
    ctx,
    isCompleted ? "step.completed" : "step.reopened",
    isCompleted
      ? `🤖 ایجنت «${ctx.agentName}» قدم «${step.title}» از پروژه «${step.project.title}» را تیک زد`
      : `🤖 ایجنت «${ctx.agentName}» قدم «${step.title}» را دوباره باز کرد`,
    "ProjectStep",
    id,
    note ? { note } : undefined,
  );

  if (isCompleted) {
    await dispatchWebhooks(ctx.user.id, "step.completed", {
      stepId: id,
      stepTitle: step.title,
      projectId: step.project.id,
      projectTitle: step.project.title,
      completedByAgent: ctx.agentName,
      note: note ?? null,
      progressPercent: progress.percent,
    });
    if (progress.percent >= 100) {
      await dispatchWebhooks(ctx.user.id, "project.completed", {
        projectId: step.project.id,
        projectTitle: step.project.title,
        completedByAgent: ctx.agentName,
      });
    }
  }

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    isCompleted: updated.isCompleted,
    completedByAgent: updated.completedByAgent,
    projectId: step.project.id,
    projectProgressPercent: progress.percent,
    nextStep: progress.nextStep ? { id: progress.nextStep.id, title: progress.nextStep.title } : null,
  });
}
