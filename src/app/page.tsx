import Link from "next/link";
import { AlertTriangle, Bot, CheckCircle2, Circle, Dumbbell, Flame, GlassWater, Lock, PartyPopper, Trophy, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { overallPercent, projectProgress, visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { dualDate, formatNumber, formatToman } from "@/lib/format";
import { ProgressBar, ProgressRing, Shell } from "@/components/ui";
import { NewProjectButton } from "@/components/new-project";
import { toggleStepAction, toggleTaskAction, updateHabitAction } from "@/app/actions";
import { financeSummary, habitDate } from "@/lib/finance";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [projects, mustDo, todayTasks, recentDone, agentLogs, finance, todayHabit] = await Promise.all([
    prisma.project.findMany({
      where: { ...visibleProjectsWhere(user), status: { in: ["ACTIVE", "PAUSED", "COMPLETED"] } },
      include: { steps: { orderBy: { order: "asc" } }, user: { select: { name: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.task.findMany({
      where: { ...visibleTasksWhere(user), priority: "MUST_DO", isCompleted: false },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    prisma.task.findMany({
      where: { ...visibleTasksWhere(user), timeframe: "DAILY" },
      orderBy: [{ isCompleted: "asc" }, { sortOrder: "asc" }],
      take: 8,
    }),
    prisma.projectStep.findMany({
      where: {
        isCompleted: true,
        completedAt: { gte: weekAgo },
        project: visibleProjectsWhere(user),
      },
      include: { project: { select: { title: true, icon: true } } },
      orderBy: { completedAt: "desc" },
      take: 6,
    }),
    prisma.agentActivityLog.findMany({
      where: { OR: [{ userId: user.id }] },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    financeSummary(user.id),
    prisma.dailyHabit.findUnique({
      where: { userId_date: { userId: user.id, date: habitDate() } },
    }),
  ]);

  const active = projects.filter((p) => p.status === "ACTIVE");
  const overall = overallPercent(active.flatMap((p) => p.steps));
  const { jalali, gregorian } = dualDate();

  return (
    <Shell user={user}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">
            {jalali} <span dir="ltr" className="text-zinc-500">· {gregorian}</span>
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">سلام {user.name} 👋 امروز قدم بعدی چیه؟</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {formatNumber(active.length)} پروژه فعال · {formatNumber(recentDone.length)} قدم انجام‌شده در هفته گذشته
          </p>
        </div>
        <div className="flex items-center gap-4">
          <ProgressRing percent={overall} />
          <NewProjectButton />
        </div>
      </header>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/finance" className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm">
          <Wallet className="h-4 w-4 text-emerald-300" />
          ارزش خالص کل: <b className="text-emerald-200">{formatToman(finance.netWorth)}</b>
          <span className="text-xs text-zinc-400">(نقدینگی {formatToman(finance.bankTotal)} + دارایی {formatToman(finance.assetsTotal)})</span>
        </Link>
        {finance.smsNeedsReview > 0 ? (
          <Link href="/finance?tab=transactions" className="inline-flex items-center gap-1.5 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-sm font-bold text-red-300">
            <AlertTriangle className="h-4 w-4" />
            {formatNumber(finance.smsNeedsReview)} پیامک نیازمند بررسی
          </Link>
        ) : null}
      </div>

      {mustDo.length > 0 ? (
        <section className="mt-6 rounded-3xl border border-red-400/40 bg-red-500/10 p-4 shadow-[0_0_30px_rgba(239,68,68,.25)]">
          <h2 className="flex items-center gap-2 font-black text-red-300">
            <AlertTriangle className="h-5 w-5" /> حتماً باید انجام شه!
          </h2>
          <ul className="mt-2 space-y-1.5">
            {mustDo.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-sm font-semibold text-red-100">
                <form action={toggleTaskAction.bind(null, task.id)}>
                  <button aria-label="انجام شد" className="text-red-300 transition hover:text-emerald-300">
                    <Circle className="h-5 w-5" />
                  </button>
                </form>
                {task.title}
                {task.waitingFor ? <span className="text-xs text-red-300/80">· منتظر: {task.waitingFor}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="projects" className="mt-8">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <Flame className="h-5 w-5 text-orange-400" /> پروژه‌ها و پیشرفت
        </h2>
        {projects.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-400">
            هنوز پروژه‌ای نداری. اولین پروژه‌ت رو بساز و قدم اول رو بردار 🚀
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => {
              const progress = projectProgress(project.steps);
              return (
                <article
                  key={project.id}
                  className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-white/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/projects/${project.id}`} className="min-w-0">
                      <div className="text-3xl">{project.icon}</div>
                      <h3 className="mt-2 truncate text-lg font-extrabold hover:text-emerald-300">{project.title}</h3>
                    </Link>
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-2 py-1 text-[11px] text-zinc-400">
                      {project.visibility === "PRIVATE" ? <Lock className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                      {project.visibility === "PRIVATE" ? "خصوصی" : "مشترک"}
                    </span>
                  </div>
                  {project.category ? <p className="mt-0.5 text-xs text-zinc-500">{project.category} · {project.user.name}</p> : null}

                  <div className="mt-4 flex items-end justify-between">
                    <span className="text-2xl font-black" style={{ color: project.color }}>
                      {progress.percent.toLocaleString("fa-IR")}٪
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatNumber(progress.doneCount)} از {formatNumber(progress.totalCount)} قدم
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar percent={progress.percent} color={project.color} />
                  </div>
                  {progress.milestone ? (
                    <p className="mt-2 flex items-center gap-1 text-xs font-bold text-amber-300">
                      <Trophy className="h-3.5 w-3.5" />
                      {progress.milestone === 100 ? "پروژه کامل شد! 🎉" : `نقطه عطف ${progress.milestone.toLocaleString("fa-IR")}٪ رد شد!`}
                    </p>
                  ) : null}
                  {project.budgetGoal ? (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-zinc-500">
                        <span>تأمین بودجه از دارایی ضدتورم</span>
                        <span>
                          {formatToman(Math.round(finance.fundedByProject.get(project.id) ?? 0))} از {formatToman(project.budgetGoal.toString())}
                        </span>
                      </div>
                      <div className="mt-1">
                        <ProgressBar
                          percent={Math.min(100, Math.round(((finance.fundedByProject.get(project.id) ?? 0) / Number(project.budgetGoal)) * 100))}
                          color="#f59e0b"
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 flex-1 rounded-2xl bg-black/25 p-3">
                    <p className="text-[11px] font-bold text-zinc-500">قدم بعدی</p>
                    {progress.nextStep ? (
                      <div className="mt-1 flex items-start gap-2">
                        <form action={toggleStepAction.bind(null, progress.nextStep.id)}>
                          <button aria-label="این قدم انجام شد" className="mt-0.5 text-zinc-400 transition hover:text-emerald-400">
                            <Circle className="h-5 w-5" />
                          </button>
                        </form>
                        <span className="text-sm font-semibold leading-6">{progress.nextStep.title}</span>
                      </div>
                    ) : (
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                        <PartyPopper className="h-4 w-4" /> همه قدم‌ها انجام شدن!
                      </p>
                    )}
                  </div>
                  <Link href={`/projects/${project.id}`} className="mt-3 text-center text-sm font-bold text-emerald-300 hover:text-emerald-200">
                    مدیریت قدم‌ها ←
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="font-black">کارهای امروز</h2>
          {todayTasks.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">کاری برای امروز ثبت نشده. برنامه‌ریز کامل در فاز ۳ میاد.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {todayTasks.map((task) => (
                <li key={task.id} className="flex items-start gap-2 text-sm">
                  <form action={toggleTaskAction.bind(null, task.id)}>
                    <button aria-label="تیک کار" className={task.isCompleted ? "text-emerald-400" : "text-zinc-500 hover:text-emerald-400"}>
                      {task.isCompleted ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                    </button>
                  </form>
                  <span className={task.isCompleted ? "text-zinc-500 line-through" : "font-medium"}>{task.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-black">
            <Trophy className="h-4 w-4 text-amber-400" /> دستاوردهای این هفته
          </h2>
          {recentDone.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">هنوز قدمی این هفته تیک نخورده؛ اولین قدم رو همین امروز بردار 💪</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {recentDone.map((step) => (
                <li key={step.id} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    {step.title}
                    <span className="block text-xs text-zinc-500">{step.project.icon} {step.project.title}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-black">
            <Bot className="h-4 w-4 text-sky-400" /> فعالیت ایجنت‌ها
          </h2>
          {agentLogs.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">هنوز فعالیتی ثبت نشده؛ اتصال ایجنت‌ها در فاز ۳ فعال می‌شه.</p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm text-zinc-300">
              {agentLogs.map((log) => (
                <li key={log.id}>
                  🤖 {log.summary}
                  <span className="block text-xs text-zinc-500">
                    {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-black">
            <Dumbbell className="h-4 w-4 text-emerald-400" /> فیتنس امروز
          </h2>
          <form action={updateHabitAction} className="mt-3">
            <input type="hidden" name="workoutDone" value={todayHabit?.workoutDone ? "0" : "1"} />
            <button className={`w-full rounded-2xl px-3 py-3 text-sm font-extrabold transition ${todayHabit?.workoutDone ? "bg-emerald-500 text-emerald-950" : "bg-white/5 text-zinc-200 hover:bg-white/10"}`}>
              {todayHabit?.workoutDone ? "ورزش انجام شد ✅" : "ورزش امروز رو انجام دادم"}
            </button>
          </form>
          <div className="mt-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-sm text-zinc-300">
              <GlassWater className="h-4 w-4 text-sky-400" /> آب: {formatNumber(todayHabit?.waterCups ?? 0)} لیوان
            </span>
            <form action={updateHabitAction}>
              <input type="hidden" name="waterDelta" value="1" />
              <button className="rounded-xl bg-sky-500 px-3 py-1.5 text-sm font-extrabold text-sky-950 hover:bg-sky-400">+۱ لیوان</button>
            </form>
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            تغذیه: {todayHabit?.dietStatus === "GREEN" ? "🟢 سالم" : todayHabit?.dietStatus === "YELLOW" ? "🟡 متوسط" : todayHabit?.dietStatus === "RED" ? "🔴 ضعیف" : "ثبت نشده"}
          </p>
          <Link href="/fitness" className="mt-2 inline-block text-sm font-bold text-emerald-300 hover:text-emerald-200">
            صفحه فیتنس ←
          </Link>
        </div>
      </section>
    </Shell>
  );
}
