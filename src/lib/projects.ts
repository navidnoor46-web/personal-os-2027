import type { Prisma, ProjectStep } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";

/** پروژه‌هایی که کاربر می‌بیند: پروژه‌های خودش + پروژه‌های SHARED دیگران. */
export function visibleProjectsWhere(user: SessionUser): Prisma.ProjectWhereInput {
  return { OR: [{ userId: user.id }, { visibility: "SHARED" }] };
}

export function visibleTasksWhere(user: SessionUser): Prisma.TaskWhereInput {
  return { OR: [{ userId: user.id }, { visibility: "SHARED" }] };
}

export type Progress = {
  percent: number;
  doneWeight: number;
  totalWeight: number;
  doneCount: number;
  totalCount: number;
  nextStep: ProjectStep | null;
  milestone: 25 | 50 | 75 | 100 | null;
};

export function projectProgress(steps: ProjectStep[]): Progress {
  const totalWeight = steps.reduce((sum, s) => sum + s.weight, 0);
  const doneWeight = steps.filter((s) => s.isCompleted).reduce((sum, s) => sum + s.weight, 0);
  const percent = totalWeight === 0 ? 0 : Math.round((doneWeight / totalWeight) * 100);
  const ordered = [...steps].sort((a, b) => a.order - b.order);
  const milestone =
    percent >= 100 ? 100 : percent >= 75 ? 75 : percent >= 50 ? 50 : percent >= 25 ? 25 : null;
  return {
    percent,
    doneWeight,
    totalWeight,
    doneCount: steps.filter((s) => s.isCompleted).length,
    totalCount: steps.length,
    nextStep: ordered.find((s) => !s.isCompleted) ?? null,
    milestone,
  };
}

export function overallPercent(allSteps: ProjectStep[]): number {
  const total = allSteps.reduce((sum, s) => sum + s.weight, 0);
  if (total === 0) return 0;
  const done = allSteps.filter((s) => s.isCompleted).reduce((sum, s) => sum + s.weight, 0);
  return Math.round((done / total) * 100);
}

export const PROJECT_ICONS = ["🚀", "🐄", "🛍️", "🤖", "📚", "💰", "🏋️", "🏠", "💻", "🌱", "🎯", "✈️"];
export const PROJECT_COLORS = ["#22c55e", "#38bdf8", "#f59e0b", "#a78bfa", "#fb7185", "#34d399", "#facc15"];
