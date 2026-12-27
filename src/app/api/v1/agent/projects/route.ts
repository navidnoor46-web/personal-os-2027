import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, jsonError, logAgentActivity } from "@/lib/agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  icon: z.string().trim().min(1).max(8).default("🚀"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#22c55e"),
  category: z.string().trim().max(60).optional(),
  visibility: z.enum(["SHARED", "PRIVATE"]).default("SHARED"),
  targetDate: z.string().datetime().optional(),
  budgetGoal: z.union([z.number(), z.string()]).optional(),
  steps: z
    .array(z.object({ title: z.string().trim().min(2).max(200), weight: z.number().int().min(1).max(100).default(10) }))
    .max(50)
    .optional(),
});

/** POST /api/v1/agent/projects — ساخت پروژه توسط ایجنت */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request, "projects:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");
  const data = parsed.data;

  const project = await prisma.project.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      icon: data.icon,
      color: data.color,
      category: data.category ?? null,
      visibility: data.visibility,
      targetDate: data.targetDate ? new Date(data.targetDate) : null,
      budgetGoal: data.budgetGoal !== undefined ? String(data.budgetGoal) : null,
      userId: ctx.user.id,
      steps: data.steps?.length
        ? { create: data.steps.map((s, i) => ({ title: s.title, weight: s.weight, order: i })) }
        : undefined,
    },
    include: { steps: { orderBy: { order: "asc" } } },
  });

  await logAgentActivity(
    ctx,
    "project.created",
    `🤖 ایجنت «${ctx.agentName}» پروژه «${project.title}» را ساخت`,
    "Project",
    project.id,
  );

  return NextResponse.json(
    {
      id: project.id,
      title: project.title,
      visibility: project.visibility,
      status: project.status,
      steps: project.steps.map((s) => ({ id: s.id, title: s.title, weight: s.weight })),
    },
    { status: 201 },
  );
}
