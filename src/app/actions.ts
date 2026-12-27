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
  revalidatePath("/projects");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(projectId: string, formData: FormData): Promise<void> {
  const { user, project } = await assertVisibleProject(projectId);
  // فقط صاحب پروژه می‌تواند مشخصات/حریم آن را عوض کند.
  if (project.userId !== user.id) redirect(`/projects/${projectId}`);
  await prisma.project.update({ where: { id: projectId }, data: parseProject(formData) });
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProjectAction(projectId: string): Promise<void> {
  const { user, project } = await assertVisibleProject(projectId);
  if (project.userId !== user.id) redirect(`/projects/${projectId}`);
  await prisma.project.delete({ where: { id: projectId } });
  revalidatePath("/");
  revalidatePath("/projects");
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
  revalidatePath("/projects");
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
  revalidatePath("/projects");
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
  revalidatePath("/projects");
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
  revalidatePath("/projects");
  revalidatePath("/planner");
}

/**
 * بستن روز: کارهای روزانه انجام‌نشده به فردا منتقل می‌شوند.
 * اگر dueDate دارند یک روز جلو می‌روند؛ اگر ندارند، فردا برایشان ست می‌شود.
 */
export async function closeDayAction(): Promise<void> {
  const user = await requireUser();
  const openTasks = await prisma.task.findMany({
    where: { ...visibleTasksWhere(user), timeframe: "DAILY", isCompleted: false },
    select: { id: true, dueDate: true },
  });
  if (openTasks.length === 0) return;

  const DAY_MS = 24 * 60 * 60 * 1000;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);

  await prisma.$transaction(
    openTasks.map((task) =>
      prisma.task.update({
        where: { id: task.id },
        data: { dueDate: task.dueDate ? new Date(task.dueDate.getTime() + DAY_MS) : tomorrow },
      }),
    ),
  );
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/planner");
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
  revalidatePath("/projects");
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
  revalidatePath("/projects");
  revalidatePath("/planner");
}

export async function deleteTaskAction(taskId: string): Promise<void> {
  await assertVisibleTask(taskId);
  await prisma.task.delete({ where: { id: taskId } });
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/planner");
}

/** ثبت پیگیری امروز برای کارهای «منتظر پیگیری» */
export async function followUpTaskAction(taskId: string): Promise<void> {
  await assertVisibleTask(taskId);
  await prisma.task.update({ where: { id: taskId }, data: { lastFollowUp: new Date() } });
  revalidatePath("/planner");
  revalidatePath("/");
  revalidatePath("/projects");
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

// ---------- حسابداری ----------

const money = (value: FormDataEntryValue | null) =>
  String(value ?? "").replace(/[^\d.]/g, "") || "0";

async function assertOwnAccount(accountId: string) {
  const user = await requireUser();
  const account = await prisma.bankAccount.findFirst({ where: { id: accountId, userId: user.id } });
  if (!account) redirect("/finance");
  return { user, account };
}

export async function createAccountAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await prisma.bankAccount.create({
    data: {
      name: z.string().trim().min(2).max(80).parse(formData.get("name")),
      bankName: String(formData.get("bankName") ?? "").trim() || null,
      // سرشماره پیامک بانک در فیلد شماره حساب نگه داشته می‌شود تا پارسر پیامک را به حساب وصل کند.
      accountNumber: String(formData.get("smsSender") ?? "").trim() || null,
      cardLast4: String(formData.get("cardLast4") ?? "").replace(/\D/g, "").slice(-4) || null,
      balance: money(formData.get("balance")),
      userId: user.id,
    },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function updateAccountAction(accountId: string, formData: FormData): Promise<void> {
  await assertOwnAccount(accountId);
  await prisma.bankAccount.update({
    where: { id: accountId },
    data: {
      name: z.string().trim().min(2).max(80).parse(formData.get("name")),
      bankName: String(formData.get("bankName") ?? "").trim() || null,
      accountNumber: String(formData.get("smsSender") ?? "").trim() || null,
      cardLast4: String(formData.get("cardLast4") ?? "").replace(/\D/g, "").slice(-4) || null,
      balance: money(formData.get("balance")),
    },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function deleteAccountAction(accountId: string): Promise<void> {
  const { user } = await assertOwnAccount(accountId);
  await prisma.bankAccount.deleteMany({ where: { id: accountId, userId: user.id } });
  revalidatePath("/finance");
  revalidatePath("/");
}

/** انتقال بین دو حساب: دو تراکنش + جابه‌جایی موجودی در یک تراکنش دیتابیسی */
export async function transferAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const fromId = String(formData.get("fromId") ?? "");
  const toId = String(formData.get("toId") ?? "");
  const amount = money(formData.get("amount"));
  if (!fromId || !toId || fromId === toId || Number(amount) <= 0) return;
  const [from, to] = await Promise.all([
    prisma.bankAccount.findFirst({ where: { id: fromId, userId: user.id } }),
    prisma.bankAccount.findFirst({ where: { id: toId, userId: user.id } }),
  ]);
  if (!from || !to) return;
  await prisma.$transaction([
    prisma.bankAccount.update({ where: { id: fromId }, data: { balance: { decrement: amount } } }),
    prisma.bankAccount.update({ where: { id: toId }, data: { balance: { increment: amount } } }),
    prisma.transaction.create({
      data: {
        type: "EXPENSE",
        amount,
        category: "انتقال",
        description: `انتقال به ${to.name}`,
        bankAccountId: fromId,
        userId: user.id,
      },
    }),
    prisma.transaction.create({
      data: {
        type: "INCOME",
        amount,
        category: "انتقال",
        description: `انتقال از ${from.name}`,
        bankAccountId: toId,
        userId: user.id,
      },
    }),
  ]);
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function createTransactionAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const type = z.enum(["INCOME", "EXPENSE"]).parse(formData.get("type"));
  const amount = money(formData.get("amount"));
  const bankAccountId = String(formData.get("bankAccountId") ?? "") || null;
  const projectId = String(formData.get("projectId") ?? "") || null;
  const dateValue = String(formData.get("date") ?? "");

  const ops = [
    prisma.transaction.create({
      data: {
        type,
        amount,
        category: String(formData.get("category") ?? "").trim() || null,
        description: String(formData.get("description") ?? "").trim() || null,
        date: dateValue ? new Date(dateValue) : new Date(),
        bankAccountId,
        projectId,
        userId: user.id,
      },
    }),
  ];
  if (bankAccountId) {
    const account = await prisma.bankAccount.findFirst({
      where: { id: bankAccountId, userId: user.id },
      select: { id: true },
    });
    if (account) {
      ops.push(
        prisma.bankAccount.update({
          where: { id: bankAccountId },
          data: {
            balance:
              type === "INCOME" ? { increment: amount } : { decrement: amount },
          },
        }) as never,
      );
    }
  }
  await prisma.$transaction(ops as never[]);
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function deleteTransactionAction(transactionId: string): Promise<void> {
  const user = await requireUser();
  await prisma.transaction.deleteMany({ where: { id: transactionId, userId: user.id } });
  revalidatePath("/finance");
  revalidatePath("/");
}

/** تأیید یک‌کلیکی پیامک نیازمند بررسی و انتساب به حساب */
export async function approveSmsAction(smsId: string, formData: FormData): Promise<void> {
  const user = await requireUser();
  const sms = await prisma.rawSmsLog.findFirst({ where: { id: smsId, userId: user.id } });
  if (!sms) return;
  const bankAccountId = String(formData.get("bankAccountId") ?? "");
  const account = await prisma.bankAccount.findFirst({
    where: { id: bankAccountId, userId: user.id },
  });
  if (!account) return;
  const type = z.enum(["INCOME", "EXPENSE"]).parse(
    formData.get("type") ?? sms.parsedType ?? "EXPENSE",
  );
  const amount = money(formData.get("amount")) !== "0"
    ? money(formData.get("amount"))
    : (sms.parsedAmount?.toString() ?? "0");

  await prisma.$transaction(async (tx) => {
    const transaction =
      Number(amount) > 0
        ? await tx.transaction.create({
            data: {
              type,
              amount,
              category: "پیامک بانکی",
              description: sms.rawText.slice(0, 200),
              bankAccountId: account.id,
              userId: user.id,
            },
          })
        : null;
    // قانون طلایی: مانده پیامک موجودی را دقیق همگام می‌کند؛ وگرنه مبلغ اعمال می‌شود.
    await tx.bankAccount.update({
      where: { id: account.id },
      data: {
        balance: sms.parsedBalance
          ? sms.parsedBalance
          : type === "INCOME"
            ? { increment: amount }
            : { decrement: amount },
      },
    });
    await tx.rawSmsLog.update({
      where: { id: sms.id },
      data: {
        status: "PARSED",
        bankAccountId: account.id,
        transactionId: transaction?.id ?? null,
        parsedType: type,
        parsedAmount: Number(amount) > 0 ? amount : sms.parsedAmount,
      },
    });
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function ignoreSmsAction(smsId: string): Promise<void> {
  const user = await requireUser();
  await prisma.rawSmsLog.updateMany({
    where: { id: smsId, userId: user.id },
    data: { status: "IGNORED" },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

// ---------- اقساط ----------

export async function createInstallmentAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const nextDue = String(formData.get("nextDueDate") ?? "");
  await prisma.installment.create({
    data: {
      title: z.string().trim().min(2).max(120).parse(formData.get("title")),
      provider: String(formData.get("provider") ?? "").trim() || null,
      totalAmount: money(formData.get("totalAmount")),
      monthlyAmount: money(formData.get("monthlyAmount")),
      totalMonths: z.coerce.number().int().min(1).max(360).parse(formData.get("totalMonths")),
      paidMonths: z.coerce.number().int().min(0).default(0).parse(formData.get("paidMonths") ?? 0),
      nextDueDate: nextDue ? new Date(nextDue) : null,
      projectId: String(formData.get("projectId") ?? "") || null,
      userId: user.id,
    },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function deleteInstallmentAction(installmentId: string): Promise<void> {
  const user = await requireUser();
  await prisma.installment.deleteMany({ where: { id: installmentId, userId: user.id } });
  revalidatePath("/finance");
  revalidatePath("/");
}

/** پرداخت قسط این ماه: paidMonths+1، کسر از حساب، ثبت تراکنش هزینه */
export async function payInstallmentAction(installmentId: string, formData: FormData): Promise<void> {
  const user = await requireUser();
  const installment = await prisma.installment.findFirst({
    where: { id: installmentId, userId: user.id },
  });
  if (!installment || installment.status !== "ACTIVE") return;
  const bankAccountId = String(formData.get("bankAccountId") ?? "") || null;
  const account = bankAccountId
    ? await prisma.bankAccount.findFirst({ where: { id: bankAccountId, userId: user.id } })
    : null;

  const paidMonths = installment.paidMonths + 1;
  const nextDue = installment.nextDueDate ? new Date(installment.nextDueDate) : new Date();
  nextDue.setMonth(nextDue.getMonth() + 1);

  await prisma.$transaction(async (tx) => {
    await tx.installment.update({
      where: { id: installmentId },
      data: {
        paidMonths,
        nextDueDate: nextDue,
        status: paidMonths >= installment.totalMonths ? "PAID" : "ACTIVE",
      },
    });
    await tx.transaction.create({
      data: {
        type: "EXPENSE",
        amount: installment.monthlyAmount,
        category: "قسط",
        description: `قسط ${installment.title}${installment.provider ? ` (${installment.provider})` : ""} — ماه ${paidMonths}`,
        bankAccountId: account?.id ?? null,
        installmentId,
        projectId: installment.projectId,
        userId: user.id,
      },
    });
    if (account) {
      await tx.bankAccount.update({
        where: { id: account.id },
        data: { balance: { decrement: installment.monthlyAmount } },
      });
    }
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

// ---------- دارایی‌های ضدتورم ----------

export async function createAssetAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await prisma.savingsAsset.create({
    data: {
      type: z.enum(["GOLD", "SILVER", "COPPER", "CRYPTO", "CASH"]).parse(formData.get("type")),
      name: z.string().trim().min(1).max(120).parse(formData.get("name")),
      quantity: money(formData.get("quantity")),
      purchasePrice:
        money(formData.get("purchasePrice")) !== "0" ? money(formData.get("purchasePrice")) : null,
      projectId: String(formData.get("projectId") ?? "") || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
      userId: user.id,
    },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function deleteAssetAction(assetId: string): Promise<void> {
  const user = await requireUser();
  await prisma.savingsAsset.deleteMany({ where: { id: assetId, userId: user.id } });
  revalidatePath("/finance");
  revalidatePath("/");
}

export async function updateAssetPriceAction(formData: FormData): Promise<void> {
  await requireUser();
  const type = z.enum(["GOLD", "SILVER", "COPPER", "CRYPTO", "CASH"]).parse(formData.get("type"));
  const priceToman = money(formData.get("priceToman"));
  await prisma.assetPrice.upsert({
    where: { type },
    update: { priceToman },
    create: { type, priceToman },
  });
  revalidatePath("/finance");
  revalidatePath("/");
}

// ---------- فیتنس ----------

export async function logWeightAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const weightKg = money(formData.get("weightKg"));
  if (Number(weightKg) <= 0) return;
  const dateValue = String(formData.get("date") ?? "");
  await prisma.weightLog.create({
    data: {
      weightKg,
      date: dateValue ? new Date(`${dateValue}T12:00:00Z`) : new Date(),
      userId: user.id,
    },
  });
  revalidatePath("/fitness");
  revalidatePath("/");
}

export async function deleteWeightAction(weightId: string): Promise<void> {
  const user = await requireUser();
  await prisma.weightLog.deleteMany({ where: { id: weightId, userId: user.id } });
  revalidatePath("/fitness");
  revalidatePath("/");
}

/** ثبت/به‌روزرسانی عادت امروز؛ فقط فیلدهای ارسال‌شده تغییر می‌کنند */
export async function updateHabitAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const { habitDate } = await import("@/lib/finance");
  const date = habitDate();
  const data: {
    workoutDone?: boolean;
    dietStatus?: "GREEN" | "YELLOW" | "RED";
    waterCups?: number;
  } = {};
  if (formData.has("workoutDone")) data.workoutDone = formData.get("workoutDone") === "1";
  if (formData.has("dietStatus")) {
    data.dietStatus = z.enum(["GREEN", "YELLOW", "RED"]).parse(formData.get("dietStatus"));
  }
  if (formData.has("waterDelta")) {
    const existing = await prisma.dailyHabit.findUnique({
      where: { userId_date: { userId: user.id, date } },
    });
    const delta = Number(formData.get("waterDelta") ?? 0);
    data.waterCups = Math.max(0, (existing?.waterCups ?? 0) + delta);
  }
  await prisma.dailyHabit.upsert({
    where: { userId_date: { userId: user.id, date } },
    update: data,
    create: { date, userId: user.id, ...data },
  });
  revalidatePath("/fitness");
  revalidatePath("/");
}
