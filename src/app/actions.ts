"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import { visibleProjectsWhere } from "@/lib/projects";

// ---------- احراز هویت ----------

export async function loginAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { username } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) redirect("/login?error=1");
  await createSession(user);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

// ---------- پروژه‌ها ----------

const projectSchema = z.object({
  title: z.string().trim().min(2, "عنوان خیلی کوتاه است").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  icon: z.string().trim().min(1).max(8).default("🚀"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#22c55e"),
  category: z.string().trim().max(60).optional().or(z.literal("")),
  visibility: z.enum(["SHARED", "PRIVATE"]).default("SHARED"),
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"]).default("ACTIVE"),
  targetDate: z.string().optional().or(z.literal("")),
  budgetGoal: z.string().optional().or(z.literal("")),
});

function parseProject(formData: FormData) {
  const parsed = projectSchema.parse(Object.fromEntries(formData.entries()));
  return {
    title: parsed.title,
    description: parsed.description || null,
    icon: parsed.icon,
    color: parsed.color,
    category: parsed.category || null,
    visibility: parsed.visibility,
    status: parsed.status,
    targetDate: parsed.targetDate ? new Date(parsed.targetDate) : null,
    budgetGoal: parsed.budgetGoal ? parsed.budgetGoal.replace(/[^\d.]/g, "") : null,
  };
}

async function assertVisibleProject(projectId: string) {
  const user = await requireUser();
  const project = await prisma.project.findFirst({
    where: { id: projectId, ...visibleProjectsWhere(user) },
  });
  if (!project) redirect("/");
  return { user, project };
}

export async function createProjectAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const data = parseProject(formData);
  const firstStep = String(formData.get("firstStep") ?? "").trim();
  const project = await prisma.project.create({
    data: {
      ...data,
      userId: user.id,
      steps: firstStep
        ? { create: [{ title: firstStep, weight: 10, order: 0 }] }
        : undefined,
    },
  });
  revalidatePath("/");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(projectId: string, formData: FormData): Promise<void> {
  const { user, project } = await assertVisibleProject(projectId);
  // فقط صاحب پروژه می‌تواند مشخصات/حریم آن را عوض کند.
  if (project.userId !== user.id) redirect(`/projects/${projectId}`);
  await prisma.project.update({ where: { id: projectId }, data: parseProject(formData) });
  revalidatePath("/");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProjectAction(projectId: string): Promise<void> {
  const { user, project } = await assertVisibleProject(projectId);
  if (project.userId !== user.id) redirect(`/projects/${projectId}`);
  await prisma.project.delete({ where: { id: projectId } });
  revalidatePath("/");
  redirect("/");
}

// ---------- قدم‌ها ----------

export async function addStepAction(projectId: string, formData: FormData): Promise<void> {
  await assertVisibleProject(projectId);
  const title = z.string().trim().min(2).max(200).parse(formData.get("title"));
  const weight = z.coerce.number().int().min(1).max(100).default(10).parse(formData.get("weight") ?? 10);
  const last = await prisma.projectStep.findFirst({
    where: { projectId },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  await prisma.projectStep.create({
    data: { title, weight, order: (last?.order ?? -1) + 1, projectId },
  });
  revalidatePath("/");
  revalidatePath(`/projects/${projectId}`);
}

export async function toggleStepAction(stepId: string): Promise<void> {
  const user = await requireUser();
  const step = await prisma.projectStep.findFirst({
    where: { id: stepId, project: visibleProjectsWhere(user) },
    include: { project: { select: { id: true, title: true } } },
  });
  if (!step) return;
  const nowCompleted = !step.isCompleted;
  await prisma.projectStep.update({
    where: { id: stepId },
    data: {
      isCompleted: nowCompleted,
      completedAt: nowCompleted ? new Date() : null,
      completedByAgent: null,
    },
  });
  if (nowCompleted) {
    await prisma.agentActivityLog.create({
      data: {
        agentName: user.name,
        action: "step.completed",
        entityType: "ProjectStep",
        entityId: stepId,
        summary: `${user.name} قدم «${step.title}» از پروژه «${step.project.title}» را انجام داد 🎉`,
        userId: user.id,
      },
    });
  }
  revalidatePath("/");
  revalidatePath(`/projects/${step.project.id}`);
}

export async function deleteStepAction(stepId: string): Promise<void> {
  const user = await requireUser();
  const step = await prisma.projectStep.findFirst({
    where: { id: stepId, project: visibleProjectsWhere(user) },
    select: { id: true, projectId: true },
  });
  if (!step) return;
  await prisma.projectStep.delete({ where: { id: stepId } });
  revalidatePath("/");
  revalidatePath(`/projects/${step.projectId}`);
}

// ---------- کارهای امروز (تیک سریع از داشبورد) ----------

export async function toggleTaskAction(taskId: string): Promise<void> {
  const user = await requireUser();
  const task = await prisma.task.findFirst({
    where: { id: taskId, OR: [{ userId: user.id }, { visibility: "SHARED" }] },
  });
  if (!task) return;
  await prisma.task.update({
    where: { id: taskId },
    data: { isCompleted: !task.isCompleted, completedAt: !task.isCompleted ? new Date() : null },
  });
  revalidatePath("/");
}
