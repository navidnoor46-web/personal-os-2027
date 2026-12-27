import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, jsonError, logAgentActivity } from "@/lib/agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional(),
  weight: z.number().int().min(1).max(100).default(10),
});

/** POST /api/v1/agent/projects/[id]/steps — افزودن قدم به پروژه */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateAgent(request, "projects:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, OR: [{ userId: ctx.user.id }, { visibility: "SHARED" }] },
  });
  if (!project) return jsonError(404, "project_not_found", "پروژه پیدا نشد یا دسترسی ندارید");

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");

  const last = await prisma.projectStep.findFirst({
    where: { projectId: id },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  const step = await prisma.projectStep.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      weight: parsed.data.weight,
      order: (last?.order ?? -1) + 1,
      projectId: id,
    },
  });

  await logAgentActivity(
    ctx,
    "step.created",
    `🤖 ایجنت «${ctx.agentName}» قدم «${step.title}» را به پروژه «${project.title}» اضافه کرد`,
    "ProjectStep",
    step.id,
  );

  return NextResponse.json(
    { id: step.id, title: step.title, weight: step.weight, projectId: id },
    { status: 201 },
  );
}
