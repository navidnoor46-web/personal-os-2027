import Link from "next/link";
import { CalendarDays, CalendarRange, Flame, Lock, PartyPopper, Plus, Trophy, Users } from "lucide-react";
import type { Task, TaskTimeframe } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { projectProgress, visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { formatNumber, formatToman } from "@/lib/format";
import { ProgressBar, Shell } from "@/components/ui";
import { NewProjectButton } from "@/components/new-project";
import { financeSummary } from "@/lib/finance";

export const dynamic = "force-dynamic";

const ROWS: {
  timeframe: TaskTimeframe;
  label: string;
  icon: typeof Flame;
  chip: string;
  box: string;
}[] = [
  {
    timeframe: "DAILY",
    label: "امروز",
    icon: Flame,
    chip: "bg-rose-600 text-white",
    box: "border-rose-400/30 bg-rose-500/10",
  },
  {
    timeframe: "WEEKLY",
    label: "این هفته",
    icon: CalendarDays,
    chip: "bg-amber-500 text-white",
    box: "border-amber-400/30 bg-amber-500/10",
  },
  {
    timeframe: "MONTHLY",
    label: "این ماه",
    icon: CalendarRange,
    chip: "bg-blue-600 text-white",
    box: "border-blue-400/30 bg-blue-500/10",
  },
];

const PRIORITY_ORDER: Record<string, number> = { MUST_DO: 0, HIGH: 1, NORMAL: 2, LOW: 3 };

function topTask(tasks: Task[], timeframe: TaskTimeframe): Task | null {
  const open = tasks
    .filter((t) => t.timeframe === timeframe && !t.isCompleted)
    .sort(
      (a, b) =>
        (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2) ||
        a.sortOrder - b.sortOrder ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );
  return open[0] ?? null;
}

export default async function ProjectsPage() {
  const user = await requireUser();

  const [projects, tasks, finance] = await Promise.all([
    prisma.project.findMany({
      where: { ...visibleProjectsWhere(user), status: { in: ["ACTIVE", "PAUSED", "COMPLETED"] } },
      include: { steps: { orderBy: { order: "asc" } }, user: { select: { name: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.task.findMany({
      where: { ...visibleTasksWhere(user), projectId: { not: null }, isCompleted: false },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    financeSummary(user.id),
  ]);

  const tasksByProject = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const list = tasksByProject.get(task.projectId) ?? [];
    list.push(task);
    tasksByProject.set(task.projectId, list);
  }

  return (
    <Shell user={user} active="projects">
      <header className="animate-rise flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">پروژه‌ها 🎯</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {formatNumber(projects.length)} پروژه · کار مهم هر پروژه برای امروز، این هفته و این ماه
          </p>
        </div>
        <NewProjectButton />
      </header>

      {projects.length === 0 ? (
        <div className="animate-rise mt-6 rounded-[2rem] border border-dashed border-white/15 bg-white/[0.03] p-10 text-center text-zinc-400">
          هنوز پروژه‌ای نداری. اولین پروژه‌ت رو بساز و قدم اول رو بردار 🚀
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project, index) => {
            const progress = projectProgress(project.steps);
            const projectTasks = tasksByProject.get(project.id) ?? [];
            return (
              <article
                key={project.id}
                className="animate-rise card-hover flex flex-col rounded-[2rem] border border-white/10 bg-white/[0.04] p-6"
                style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/projects/${project.id}`} className="min-w-0 transition hover:opacity-85">
                    <div className="text-4xl">{project.icon}</div>
                    <h2 className="mt-2 truncate text-lg font-black">{project.title}</h2>
                  </Link>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-zinc-400">
                    {project.visibility === "PRIVATE" ? <Lock className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                    {project.visibility === "PRIVATE" ? "خصوصی" : "مشترک"}
                  </span>
                </div>
                {project.category ? (
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {project.category} · {project.user.name}
                    {project.status === "PAUSED" ? " · متوقف" : project.status === "COMPLETED" ? " · کامل‌شده" : ""}
                  </p>
                ) : null}

                <div className="mt-4 flex items-end justify-between">
                  <span className="text-3xl font-black" style={{ color: project.color }}>
                    {formatNumber(progress.percent)}٪
                  </span>
                  <span className="text-xs text-zinc-500">
                    {formatNumber(progress.doneCount)} از {formatNumber(progress.totalCount)} قدم
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar percent={progress.percent} color={project.color} />
                </div>
                {progress.milestone ? (
                  <p className="mt-2 flex items-center gap-1 text-xs font-bold text-amber-300">
                    <Trophy className="h-3.5 w-3.5" />
                    {progress.milestone === 100
                      ? "پروژه کامل شد! 🎉"
                      : `نقطه عطف ${formatNumber(progress.milestone)}٪ رد شد!`}
                  </p>
                ) : null}
                {project.budgetGoal ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    تأمین بودجه: {formatToman(Math.round(finance.fundedByProject.get(project.id) ?? 0))} از{" "}
                    {formatToman(project.budgetGoal.toString())}
                  </p>
                ) : null}

                <div className="mt-4 rounded-2xl bg-black/25 p-3.5">
                  <p className="text-[11px] font-bold text-zinc-500">قدم بعدی</p>
                  {progress.nextStep ? (
                    <p className="mt-1 text-sm font-bold leading-7">{progress.nextStep.title}</p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                      <PartyPopper className="h-4 w-4" /> همه قدم‌ها انجام شدن!
                    </p>
                  )}
                </div>

                <div className="mt-3 grid flex-1 content-start gap-2">
                  {ROWS.map((row) => {
                    const task = topTask(projectTasks, row.timeframe);
                    return (
                      <div
                        key={row.timeframe}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 ${row.box}`}
                      >
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${row.chip}`}
                        >
                          <row.icon className="h-3 w-3" />
                          {row.label}
                        </span>
                        {task ? (
                          <span className="min-w-0 flex-1 truncate text-sm font-bold" title={task.title}>
                            {task.title}
                            {task.priority === "MUST_DO" ? " 🔥" : ""}
                          </span>
                        ) : (
                          <>
                            <span className="flex-1 text-sm text-zinc-500">کاری ثبت نشده</span>
                            <Link
                              href={`/planner?tab=${row.timeframe}&project=${project.id}`}
                              className="inline-flex shrink-0 items-center gap-0.5 text-xs font-black text-emerald-300 transition hover:text-emerald-200 active:scale-95"
                            >
                              <Plus className="h-3.5 w-3.5" /> افزودن
                            </Link>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <Link
                  href={`/projects/${project.id}`}
                  className="mt-4 rounded-2xl bg-white/5 py-2.5 text-center text-sm font-black transition hover:bg-white/10 active:scale-[0.98]"
                >
                  مدیریت قدم‌ها ←
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
