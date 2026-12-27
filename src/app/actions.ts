"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import { projectProgress, visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { dispatchWebhooks, generateAgentKey, sendWebhook, sha256 } from "@/lib/agent";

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
    await dispatchWebhooks(user.id, "step.completed", {
      stepId,
      stepTitle: step.title,
      projectId: step.project.id,
      projectTitle: step.project.title,
      completedBy: user.name,
    });
    const steps = await prisma.projectStep.findMany({ where: { projectId: step.project.id } });
    if (projectProgress(steps).percent >= 100) {
      await dispatchWebhooks(user.id, "project.completed", {
        projectId: step.project.id,
        projectTitle: step.project.title,
      });
    }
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

// ---------- برنامه‌ریز: کارها ----------

const taskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  timeframe: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).default("DAILY"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "MUST_DO"]).default("NORMAL"),
  visibility: z.enum(["SHARED", "PRIVATE"]).default("SHARED"),
  dueDate: z.string().optional().or(z.literal("")),
  waitingFor: z.string().trim().max(120).optional().or(z.literal("")),
  projectId: z.string().optional().or(z.literal("")),
});

function parseTask(formData: FormData) {
  const parsed = taskSchema.parse(Object.fromEntries(formData.entries()));
  return {
    title: parsed.title,
    notes: parsed.notes || null,
    timeframe: parsed.timeframe,
    priority: parsed.priority,
    visibility: parsed.visibility,
    dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
    waitingFor: parsed.waitingFor || null,
    projectId: parsed.projectId || null,
  };
}

async function assertVisibleTask(taskId: string) {
  const user = await requireUser();
  const task = await prisma.task.findFirst({
    where: { id: taskId, ...visibleTasksWhere(user) },
  });
  if (!task) redirect("/planner");
  return { user, task };
}

export async function createTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const data = parseTask(formData);
  if (data.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, ...visibleProjectsWhere(user) },
      select: { id: true },
    });
    if (!project) data.projectId = null;
  }
  const task = await prisma.task.create({
    data: { ...data, userId: user.id, lastFollowUp: data.waitingFor ? new Date() : null },
  });
  if (task.priority === "MUST_DO") {
    await dispatchWebhooks(user.id, "task.must_do_due", {
      taskId: task.id,
      title: task.title,
      timeframe: task.timeframe,
      dueDate: task.dueDate?.toISOString() ?? null,
    });
  }
  revalidatePath("/");
  revalidatePath("/planner");
}

export async function updateTaskAction(taskId: string, formData: FormData): Promise<void> {
  const { task } = await assertVisibleTask(taskId);
  const data = parseTask(formData);
  await prisma.task.update({
    where: { id: taskId },
    data: {
      ...data,
      lastFollowUp: data.waitingFor && !task.waitingFor ? new Date() : task.lastFollowUp,
    },
  });
  revalidatePath("/");
  revalidatePath("/planner");
}

export async function deleteTaskAction(taskId: string): Promise<void> {
  await assertVisibleTask(taskId);
  await prisma.task.delete({ where: { id: taskId } });
  revalidatePath("/");
  revalidatePath("/planner");
}

/** ثبت پیگیری امروز برای کارهای «منتظر پیگیری» */
export async function followUpTaskAction(taskId: string): Promise<void> {
  await assertVisibleTask(taskId);
  await prisma.task.update({ where: { id: taskId }, data: { lastFollowUp: new Date() } });
  revalidatePath("/planner");
}

// ---------- هاب ایجنت‌ها: کلیدها ----------

export type CreateKeyState = { rawKey?: string; name?: string; error?: string };

export async function createAgentKeyAction(
  _prev: CreateKeyState,
  formData: FormData,
): Promise<CreateKeyState> {
  const user = await requireUser();
  const name = z.string().trim().min(2).max(60).safeParse(formData.get("name"));
  if (!name.success) return { error: "نام کلید را وارد کن" };
  const scopes = formData.getAll("scopes").map(String).filter(Boolean);
  if (scopes.length === 0) return { error: "حداقل یک دسترسی انتخاب کن" };

  const rawKey = generateAgentKey();
  await prisma.agentApiKey.create({
    data: {
      name: name.data,
      keyHash: sha256(rawKey),
      keyPrefix: rawKey.slice(0, 16),
      scopes,
      userId: user.id,
    },
  });
  revalidatePath("/agents");
  // کلید خام فقط همین یک‌بار برگردانده می‌شود و جایی ذخیره نمی‌شود.
  return { rawKey, name: name.data };
}

export async function toggleAgentKeyAction(keyId: string): Promise<void> {
  const user = await requireUser();
  const key = await prisma.agentApiKey.findFirst({ where: { id: keyId, userId: user.id } });
  if (!key) return;
  await prisma.agentApiKey.update({ where: { id: keyId }, data: { isActive: !key.isActive } });
  revalidatePath("/agents");
}

export async function deleteAgentKeyAction(keyId: string): Promise<void> {
  const user = await requireUser();
  await prisma.agentApiKey.deleteMany({ where: { id: keyId, userId: user.id } });
  revalidatePath("/agents");
}

// ---------- هاب ایجنت‌ها: وب‌هوک‌ها ----------

export async function createWebhookAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(60),
      targetUrl: z.string().trim().url(),
      secret: z.string().trim().max(200).optional().or(z.literal("")),
    })
    .parse(Object.fromEntries(formData.entries()));
  const events = formData.getAll("events").map(String).filter(Boolean);
  await prisma.webhookSubscription.create({
    data: {
      name: parsed.name,
      targetUrl: parsed.targetUrl,
      secret: parsed.secret || null,
      events,
      userId: user.id,
    },
  });
  revalidatePath("/agents");
}

export async function toggleWebhookAction(webhookId: string): Promise<void> {
  const user = await requireUser();
  const hook = await prisma.webhookSubscription.findFirst({
    where: { id: webhookId, userId: user.id },
  });
  if (!hook) return;
  await prisma.webhookSubscription.update({
    where: { id: webhookId },
    data: { isActive: !hook.isActive },
  });
  revalidatePath("/agents");
}

export async function deleteWebhookAction(webhookId: string): Promise<void> {
  const user = await requireUser();
  await prisma.webhookSubscription.deleteMany({ where: { id: webhookId, userId: user.id } });
  revalidatePath("/agents");
}

export type TestWebhookState = { message?: string };

export async function testWebhookAction(
  _prev: TestWebhookState,
  formData: FormData,
): Promise<TestWebhookState> {
  const user = await requireUser();
  const webhookId = String(formData.get("webhookId") ?? "");
  const hook = await prisma.webhookSubscription.findFirst({
    where: { id: webhookId, userId: user.id },
  });
  if (!hook) return { message: "وب‌هوک پیدا نشد" };
  const result = await sendWebhook(hook.targetUrl, hook.secret, "webhook.test", {
    message: "تست وب‌هوک سیستم عامل شخصی ۲۰۲۷",
    webhookName: hook.name,
  });
  return {
    message: result.ok
      ? `✅ تست ارسال شد و پاسخ ${result.status} گرفتیم`
      : `❌ ارسال تست ناموفق بود${result.status ? ` (پاسخ ${result.status})` : ""}${result.error ? `: ${result.error}` : ""}`,
  };
}
