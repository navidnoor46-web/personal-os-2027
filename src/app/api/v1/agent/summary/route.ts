import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, logAgentActivity } from "@/lib/agent";
import { overallPercent, projectProgress } from "@/lib/projects";
import { dualDate } from "@/lib/format";

export const dynamic = "force-dynamic";

/** GET /api/v1/agent/summary — کانتکست فوری برای ایجنت */
export async function GET(request: Request) {
  const auth = await authenticateAgent(request, "read:all");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;
  const userId = ctx.user.id;
  const visible = { OR: [{ userId }, { visibility: "SHARED" as const }] };

  const [projects, mustDo, todayTasks, waiting, bankAccounts, savings, prices, recentActivity] =
    await Promise.all([
      prisma.project.findMany({
        where: { ...visible, status: { in: ["ACTIVE", "PAUSED", "COMPLETED"] } },
        include: { steps: { orderBy: { order: "asc" } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.task.findMany({
        where: { ...visible, priority: "MUST_DO", isCompleted: false },
        orderBy: { dueDate: "asc" },
      }),
      prisma.task.findMany({
        where: { ...visible, timeframe: "DAILY" },
        orderBy: [{ isCompleted: "asc" }, { sortOrder: "asc" }],
      }),
      prisma.task.findMany({
        where: { ...visible, waitingFor: { not: null }, isCompleted: false },
        orderBy: { lastFollowUp: "asc" },
      }),
      prisma.bankAccount.findMany({ where: { userId, isActive: true } }),
      prisma.savingsAsset.findMany({ where: { userId } }),
      prisma.assetPrice.findMany(),
      prisma.agentActivityLog.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

  const priceByType = new Map(prices.map((p) => [p.type, Number(p.priceToman)]));
  const bankTotal = bankAccounts.reduce((sum, a) => sum + Number(a.balance), 0);
  const savingsTotal = savings.reduce(
    (sum, asset) => sum + Number(asset.quantity) * (priceByType.get(asset.type) ?? 0),
    0,
  );
  const staleBefore = Date.now() - 5 * 24 * 60 * 60 * 1000;

  await logAgentActivity(ctx, "summary.read", `ایجنت «${ctx.agentName}» خلاصه وضعیت را خواند`);

  return NextResponse.json({
    user: { name: ctx.user.name, username: ctx.user.username, role: ctx.user.role },
    agent: ctx.agentName,
    date: dualDate(),
    overallProgressPercent: overallPercent(
      projects.filter((p) => p.status === "ACTIVE").flatMap((p) => p.steps),
    ),
    projects: projects.map((project) => {
      const progress = projectProgress(project.steps);
      return {
        id: project.id,
        title: project.title,
        icon: project.icon,
        category: project.category,
        visibility: project.visibility,
        status: project.status,
        budgetGoalToman: project.budgetGoal?.toString() ?? null,
        targetDate: project.targetDate?.toISOString() ?? null,
        progressPercent: progress.percent,
        doneSteps: progress.doneCount,
        totalSteps: progress.totalCount,
        nextStep: progress.nextStep
          ? { id: progress.nextStep.id, title: progress.nextStep.title, weight: progress.nextStep.weight }
          : null,
        steps: project.steps.map((s) => ({
          id: s.id,
          title: s.title,
          weight: s.weight,
          isCompleted: s.isCompleted,
          completedByAgent: s.completedByAgent,
        })),
      };
    }),
    mustDoTasks: mustDo.map(serializeTask),
    todayTasks: todayTasks.map(serializeTask),
    waitingFor: waiting.map((task) => ({
      ...serializeTask(task),
      stale: !task.lastFollowUp || task.lastFollowUp.getTime() < staleBefore,
    })),
    finance: {
      bankBalanceToman: bankTotal,
      savingsValueToman: savingsTotal,
      netWorthToman: bankTotal + savingsTotal,
    },
    recentAgentActivity: recentActivity.map((log) => ({
      agentName: log.agentName,
      action: log.action,
      summary: log.summary,
      createdAt: log.createdAt.toISOString(),
    })),
  });
}

function serializeTask(task: {
  id: string;
  title: string;
  notes: string | null;
  timeframe: string;
  priority: string;
  visibility: string;
  isCompleted: boolean;
  dueDate: Date | null;
  waitingFor: string | null;
  lastFollowUp: Date | null;
  projectId: string | null;
}) {
  return {
    id: task.id,
    title: task.title,
    notes: task.notes,
    timeframe: task.timeframe,
    priority: task.priority,
    visibility: task.visibility,
    isCompleted: task.isCompleted,
    dueDate: task.dueDate?.toISOString() ?? null,
    waitingFor: task.waitingFor,
    lastFollowUp: task.lastFollowUp?.toISOString() ?? null,
    projectId: task.projectId,
  };
}
