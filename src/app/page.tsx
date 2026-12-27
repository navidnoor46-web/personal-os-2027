import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bot,
  ClipboardPlus,
  CalendarClock,
  CheckCircle2,
  Circle,
  Dumbbell,
  Flame,
  FolderKanban,
  GlassWater,
  Hourglass,
  MessageSquareWarning,
  MoonStar,
  Plus,
  Receipt,
  Scale,
  Target,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { dualDate, formatNumber, formatToman } from "@/lib/format";
import { Shell, inputClass } from "@/components/ui";
import { closeDayAction, createTaskAction, toggleTaskAction, updateHabitAction } from "@/app/actions";
import { NewProjectButton } from "@/components/new-project";
import { financeSummary, habitDate } from "@/lib/finance";
import { getWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

const PRIORITY_ORDER: Record<string, number> = { MUST_DO: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
const DAY_MS = 24 * 60 * 60 * 1000;
const TIMELINE_COLORS = ["#2563eb", "#9333ea", "#db2777", "#f59e0b", "#0ea5e9", "#22c55e", "#e11d48", "#14b8a6"];

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Tehran" }).format(new Date()),
  );
  if (hour >= 5 && hour < 12) return "صبح بخیر";
  if (hour >= 12 && hour < 15) return "ظهر بخیر";
  if (hour >= 15 && hour < 19) return "عصر بخیر";
  return "شب بخیر";
}

function daysUntil(date: Date): number {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - start.getTime()) / DAY_MS);
}

/** ساعت تسک اگر dueDate ساعت واقعی داشته باشد (نیمه‌شب UTC یعنی فقط تاریخ) */
function taskTime(date: Date | null): string | null {
  if (!date) return null;
  if (date.getUTCHours() === 0 && date.getUTCMinutes() === 0) return null;
  return new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tehran",
  }).format(date);
}

export default async function HomePage() {
  const user = await requireUser();

  const [dailyTasks, projects, nearestInstallment, waitingTasks, finance, todayHabit, weather, weightLogs, weekTasks, agentActivity, recentDone] =
    await Promise.all([
      prisma.task.findMany({
        where: { ...visibleTasksWhere(user), timeframe: "DAILY" },
        include: { project: { select: { title: true, icon: true } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.project.findMany({
        where: { ...visibleProjectsWhere(user), status: "ACTIVE" },
        select: {
          id: true,
          title: true,
          icon: true,
          color: true,
          steps: {
            select: { title: true, weight: true, isCompleted: true, order: true },
            orderBy: { order: "asc" },
          },
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.installment.findFirst({
        where: { userId: user.id, status: "ACTIVE" },
        orderBy: [{ nextDueDate: { sort: "asc", nulls: "last" } }],
      }),
      prisma.task.findMany({
        where: { ...visibleTasksWhere(user), waitingFor: { not: null }, isCompleted: false },
        include: { project: { select: { title: true, icon: true } } },
        orderBy: [{ lastFollowUp: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
      }),
      financeSummary(user.id),
      prisma.dailyHabit.findUnique({
        where: { userId_date: { userId: user.id, date: habitDate() } },
      }),
      getWeather(),
      prisma.weightLog.findMany({
        where: { userId: user.id },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 2,
      }),
      prisma.task.findMany({
        where: { ...visibleTasksWhere(user), timeframe: { in: ["DAILY", "WEEKLY"] } },
        select: { dueDate: true, createdAt: true, isCompleted: true },
      }),
      prisma.agentActivityLog.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.task.findMany({
        where: {
          ...visibleTasksWhere(user),
          isCompleted: true,
          completedAt: { gte: new Date(Date.now() - 7 * DAY_MS) },
        },
        select: { completedAt: true },
      }),
    ]);

  const tasks = [...dailyTasks].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);
  });
  const doneCount = tasks.filter((t) => t.isCompleted).length;
  const openCount = tasks.length - doneCount;
  const todayPercent = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  const { jalali, gregorian } = dualDate();

  // آمار سریع هدر
  const focusTasks = tasks.filter((t) => t.priority === "MUST_DO" || t.priority === "HIGH");
  const focusDone = focusTasks.filter((t) => t.isCompleted).length;
  const waterCups = todayHabit?.waterCups ?? 0;
  const habitsDone =
    (todayHabit?.workoutDone ? 1 : 0) +
    (todayHabit?.dietStatus === "GREEN" ? 1 : 0) +
    (waterCups >= 8 ? 1 : 0);

  // منتظر پیگیری و قسط
  const waiting = waitingTasks[0] ?? null;
  const waitingDays = waiting
    ? Math.max(0, Math.floor((Date.now() - (waiting.lastFollowUp ?? waiting.createdAt).getTime()) / DAY_MS))
    : 0;
  const installmentDays = nearestInstallment?.nextDueDate ? daysUntil(nearestInstallment.nextDueDate) : null;

  // وزن و تغییر نسبت به ثبت قبلی
  const latestWeight = weightLogs[0] ? Number(weightLogs[0].weightKg) : null;
  const weightDiff =
    weightLogs.length > 1 ? Number(weightLogs[0].weightKg) - Number(weightLogs[1].weightKg) : null;

  // پیشرفت کلی وزن‌دار همه پروژه‌های فعال
  const totalWeight = projects.reduce((sum, p) => sum + p.steps.reduce((s, step) => s + step.weight, 0), 0);
  const doneWeight = projects.reduce(
    (sum, p) => sum + p.steps.filter((step) => step.isCompleted).reduce((s, step) => s + step.weight, 0),
    0,
  );
  const overallPercent = totalWeight === 0 ? 0 : Math.round((doneWeight / totalWeight) * 100);

  // تایم‌لاین روز: اول ساعت‌دارها به ترتیب ساعت، بعد بقیه به ترتیب اولویت
  const timeline = [...dailyTasks].sort((a, b) => {
    const aTime = taskTime(a.dueDate) ? a.dueDate!.getTime() : null;
    const bTime = taskTime(b.dueDate) ? b.dueDate!.getTime() : null;
    if (aTime !== null && bTime !== null) return aTime - bTime;
    if (aTime !== null) return -1;
    if (bTime !== null) return 1;
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);
  });
  const nowTaskId = timeline.find((t) => !t.isCompleted)?.id ?? null;

  // ساعت‌های شلوغ هفته: توزیع تسک‌های روزانه/هفتگی روی شنبه تا جمعه همین هفته
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 1) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart.getTime() + i * DAY_MS);
    const label = new Intl.DateTimeFormat("fa-IR", { weekday: "short" }).format(date);
    const count = weekTasks.filter((t) => {
      const when = t.dueDate ?? t.createdAt;
      return when >= date && when < new Date(date.getTime() + DAY_MS);
    }).length;
    return { label, count, isToday: daysUntil(date) === 0 };
  });
  const maxWeekCount = Math.max(1, ...weekDays.map((d) => d.count));

  // روند انجام کار در ۷ روز اخیر
  const doneTrend = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - i));
    const count = recentDone.filter(
      (t) => t.completedAt && t.completedAt >= date && t.completedAt < new Date(date.getTime() + DAY_MS),
    ).length;
    return {
      label: i === 6 ? "امروز" : new Intl.DateTimeFormat("fa-IR", { weekday: "short" }).format(date),
      count,
      isToday: i === 6,
    };
  });
  const maxDone = Math.max(1, ...doneTrend.map((d) => d.count));

  // کارت پروژه‌های فعال با قدم بعدی
  const projectCards = projects.map((p) => {
    const total = p.steps.reduce((sum, step) => sum + step.weight, 0);
    const done = p.steps.filter((step) => step.isCompleted).reduce((sum, step) => sum + step.weight, 0);
    return {
      ...p,
      percent: total === 0 ? 0 : Math.round((done / total) * 100),
      nextStep: p.steps.find((step) => !step.isCompleted) ?? null,
    };
  });

  // موارد فوری برای بنر برجسته
  const urgent: { href: string; text: string }[] = [];
  if (nearestInstallment && installmentDays !== null && installmentDays <= 7) {
    urgent.push({
      href: "/finance?tab=installments",
      text:
        installmentDays < 0
          ? `قسط «${nearestInstallment.title}» ${formatNumber(Math.abs(installmentDays))} روز از سررسیدش گذشته`
          : installmentDays === 0
            ? `قسط «${nearestInstallment.title}» امروز سررسیده`
            : `قسط «${nearestInstallment.title}» ${formatNumber(installmentDays)} روز دیگه سررسیده`,
    });
  }
  if (waiting && waitingDays > 5) {
    urgent.push({
      href: "/planner",
      text: `منتظر «${waiting.waitingFor}» هستی و ${formatNumber(waitingDays)} روز از آخرین پیگیری گذشته`,
    });
  }
  if (finance.smsNeedsReview > 0) {
    urgent.push({
      href: "/finance?tab=transactions",
      text: `${formatNumber(finance.smsNeedsReview)} پیامک بانکی منتظر بررسی و تأیید توست`,
    });
  }

  const quickStats = [
    { label: "باقی‌مانده امروز", value: `${formatNumber(openCount)} از ${formatNumber(tasks.length)}` },
    { label: "تمرکز", value: `${formatNumber(focusDone)} از ${formatNumber(focusTasks.length)}` },
    { label: "عادت‌ها", value: `${formatNumber(habitsDone)} از ${formatNumber(3)}` },
  ];

  return (
    <Shell user={user} active="dashboard">
      {/* هدر گرادیانی */}
      <header className="animate-rise relative overflow-hidden rounded-[2rem] bg-gradient-to-bl from-sky-400 via-cyan-300 to-amber-300 p-6 text-slate-900 shadow-[0_20px_50px_rgba(56,189,248,.25)] sm:p-8">
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-72 rounded-[100%] bg-emerald-400/50 blur-sm" />
        <div className="pointer-events-none absolute -right-8 -top-14 h-36 w-36 rounded-full bg-white/40 blur-md" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/55 px-3 py-1 text-xs font-bold">
              <span>{jalali}</span>
              <span dir="ltr" className="font-medium opacity-70">{gregorian}</span>
            </p>
            <h1 className="mt-3 text-3xl font-black leading-snug sm:text-4xl">
              {greeting()}، {user.name} 🌿
            </h1>
            <p className="mt-1.5 text-sm font-medium opacity-80">
              {tasks.length === 0
                ? "امروز کاری ثبت نشده؛ یه کار مهم اضافه کن و شروع کن."
                : doneCount === tasks.length
                  ? "همه کارهای امروز انجام شد، آفرین! 🎉"
                  : `امروز ${formatNumber(openCount)} کار مهم مونده. آروم و با تمرکز جلو برو.`}
            </p>
            {weather ? (
              <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white/60 px-3 py-1.5 text-xs font-bold">
                <span>{weather.emoji} {weather.city} {formatNumber(weather.temp)}° ـ {weather.label}</span>
                {weather.tomorrowTemp !== null ? (
                  <span className="opacity-75">
                    · فردا {weather.tomorrowEmoji} {formatNumber(weather.tomorrowTemp)}° {weather.tomorrowLabel}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <div
              className="grid h-28 w-28 place-items-center rounded-full shadow-[0_14px_30px_rgba(15,23,42,.25)] transition-all duration-700"
              style={{
                background: `conic-gradient(#0f766e 0 ${todayPercent}%, rgba(255,255,255,.55) ${todayPercent}% 100%)`,
              }}
            >
              <div className="grid h-[5.5rem] w-[5.5rem] place-items-center rounded-full bg-white text-center">
                <div>
                  <div className="text-lg font-black leading-none">
                    {formatNumber(doneCount)} از {formatNumber(tasks.length)}
                  </div>
                  <div className="mt-1 text-[10px] font-bold opacity-60">کار امروز</div>
                </div>
              </div>
            </div>
            <span className="rounded-full bg-white/55 px-2.5 py-0.5 text-[11px] font-black">
              {formatNumber(todayPercent)}٪ انجام شده
            </span>
          </div>
        </div>

        {/* آمار سریع شیشه‌ای */}
        <div className="relative mt-6 grid grid-cols-3 gap-2.5 sm:gap-3">
          {quickStats.map((stat, i) => (
            <div
              key={stat.label}
              className="animate-rise rounded-2xl border border-white/50 bg-white/40 px-3 py-2.5 backdrop-blur-sm sm:px-4"
              style={{ animationDelay: `${120 + i * 80}ms` }}
            >
              <div className="text-[10px] font-bold opacity-70 sm:text-[11px]">{stat.label}</div>
              <div className="mt-0.5 text-base font-black leading-6 sm:text-lg">{stat.value}</div>
            </div>
          ))}
        </div>
      </header>

      {/* بنر موارد فوری */}
      {urgent.length > 0 ? (
        <section className="animate-rise mt-5 grid gap-2" style={{ animationDelay: "70ms" }} aria-label="موارد فوری">
          {urgent.map((item) => (
            <Link
              key={item.text}
              href={item.href}
              className="card-hover flex items-center gap-2.5 rounded-2xl border border-rose-400/40 bg-gradient-to-l from-rose-500/20 to-rose-500/5 px-4 py-3 text-sm font-bold"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
              <span>{item.text}</span>
            </Link>
          ))}
        </section>
      ) : null}

      {/* ردیف کارت‌های رنگی کوچک */}
      <section className="animate-rise mt-6" style={{ animationDelay: "120ms" }} aria-label="خلاصه امروز">
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <div className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-sky-400/30 bg-gradient-to-b from-sky-500/20 to-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <Link href="/fitness" aria-label="صفحه فیتنس">
                <GlassWater className="h-6 w-6 text-sky-400" />
              </Link>
              <span className="text-[11px] font-bold opacity-60">آب</span>
              <form action={updateHabitAction}>
                <input type="hidden" name="waterDelta" value="1" />
                <button
                  aria-label="یک لیوان آب اضافه کن"
                  className="grid h-8 w-8 place-items-center rounded-full bg-sky-500 text-lg font-black leading-none text-sky-950 shadow-[0_6px_16px_rgba(14,165,233,.5)] transition hover:scale-110 hover:bg-sky-400"
                >
                  +
                </button>
              </form>
            </div>
            <p className="mt-2.5 font-black">
              {formatNumber(waterCups)} از {formatNumber(8)} لیوان
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="animate-fill h-full rounded-full bg-sky-400 transition-all duration-700"
                style={{ width: `${Math.min(100, (waterCups / 8) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] opacity-60">{waterCups >= 8 ? "کامل شد 🎉" : "با + یه لیوان اضافه کن"}</p>
          </div>

          <Link
            href="/fitness"
            className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-emerald-500/20 to-white/[0.03] p-4"
          >
            <div className="flex items-center justify-between">
              <Scale className="h-6 w-6 text-emerald-400" />
              <span className="text-[11px] font-bold opacity-60">وزن</span>
            </div>
            <p className="mt-2.5 font-black">
              {latestWeight !== null ? `${formatNumber(latestWeight)} کیلو` : "ثبت نشده"}
            </p>
            <p className="mt-1.5 text-[11px] opacity-60">
              {weightDiff === null
                ? latestWeight !== null
                  ? "اولین ثبت وزن"
                  : "وزنت رو ثبت کن"
                : weightDiff === 0
                  ? "بدون تغییر"
                  : weightDiff < 0
                    ? `${formatNumber(Math.abs(weightDiff))} کیلو کمتر از قبل 📉`
                    : `${formatNumber(weightDiff)} کیلو بیشتر از قبل 📈`}
            </p>
          </Link>

          <Link
            href="/finance"
            className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-violet-400/30 bg-gradient-to-b from-violet-500/20 to-white/[0.03] p-4"
          >
            <div className="flex items-center justify-between">
              <Wallet className="h-6 w-6 text-violet-400" />
              <span className="text-[11px] font-bold opacity-60">دارایی خالص</span>
            </div>
            <p className="mt-2.5 font-black">{formatToman(finance.netWorth)}</p>
            <p className="mt-1.5 text-[11px] opacity-60">
              نقدینگی {formatToman(finance.bankTotal)}
            </p>
          </Link>

          <Link
            href="/finance?tab=installments"
            className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-amber-400/30 bg-gradient-to-b from-amber-500/20 to-white/[0.03] p-4"
          >
            <div className="flex items-center justify-between">
              <Receipt className="h-6 w-6 text-amber-400" />
              <span className="text-[11px] font-bold opacity-60">قسط نزدیک</span>
            </div>
            {nearestInstallment ? (
              <>
                <p className="mt-2.5 font-black">
                  {installmentDays === null
                    ? nearestInstallment.title
                    : installmentDays < 0
                      ? `${formatNumber(Math.abs(installmentDays))} روز گذشته!`
                      : installmentDays === 0
                        ? "امروز سررسیده"
                        : `${formatNumber(installmentDays)} روز دیگه`}
                </p>
                <p className="mt-1.5 truncate text-[11px] opacity-60">
                  {nearestInstallment.title} · {formatToman(nearestInstallment.monthlyAmount.toString())}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2.5 font-black">قسطی نیست 🎉</p>
                <p className="mt-1.5 text-[11px] opacity-60">همه اقساط تسویه‌ان</p>
              </>
            )}
          </Link>

          <Link
            href="/planner"
            className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-pink-400/30 bg-gradient-to-b from-pink-500/20 to-white/[0.03] p-4"
          >
            <div className="flex items-center justify-between">
              <Hourglass className="h-6 w-6 text-pink-400" />
              <span className="text-[11px] font-bold opacity-60">منتظر پیگیری</span>
            </div>
            <p className="mt-2.5 font-black">
              {waitingTasks.length > 0 ? `${formatNumber(waitingTasks.length)} مورد` : "موردی نیست 🎉"}
            </p>
            <p className="mt-1.5 truncate text-[11px] opacity-60">
              {waiting
                ? `کهنه‌ترین: ${waiting.waitingFor} · ${formatNumber(waitingDays)} روز`
                : "همه پیگیری‌ها به‌روزن"}
            </p>
          </Link>

          {finance.smsNeedsReview > 0 ? (
            <Link
              href="/finance?tab=transactions"
              className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-red-400/40 bg-gradient-to-b from-red-500/25 to-white/[0.03] p-4"
            >
              <div className="flex items-center justify-between">
                <MessageSquareWarning className="h-6 w-6 text-red-400" />
                <span className="text-[11px] font-bold opacity-60">پیامک بانکی</span>
              </div>
              <p className="mt-2.5 font-black">{formatNumber(finance.smsNeedsReview)} نیازمند بررسی</p>
              <p className="mt-1.5 text-[11px] opacity-60">منتظر تأیید توست</p>
            </Link>
          ) : null}

          <Link
            href="/projects"
            className="card-hover min-w-[9.5rem] flex-1 snap-start rounded-3xl border border-teal-400/30 bg-gradient-to-b from-teal-500/20 to-white/[0.03] p-4"
          >
            <div className="flex items-center justify-between">
              <FolderKanban className="h-6 w-6 text-teal-400" />
              <span className="text-[11px] font-bold opacity-60">پروژه‌ها</span>
            </div>
            <p className="mt-2.5 font-black">{formatNumber(overallPercent)}٪ پیشرفت کل</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="animate-fill h-full rounded-full bg-teal-400 transition-all duration-700"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] opacity-60">{formatNumber(projects.length)} پروژه فعال</p>
          </Link>
        </div>
      </section>

      {/* کارهای مهم امروز */}
      <section className="animate-rise mt-8" style={{ animationDelay: "190ms" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-black">
            <Flame className="h-5 w-5 text-rose-400" /> کارهای مهم امروز
          </h2>
          <span className="text-xs text-zinc-500">از همه پروژه‌ها</span>
        </div>

        {tasks.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-8 text-center text-sm text-zinc-400">
            کاری برای امروز نداری 🌤️ اولین کار مهم امروز رو پایین اضافه کن.
          </div>
        ) : (
          <ul className="mt-4 grid gap-3">
            {tasks.map((task) => {
              const mustDo = task.priority === "MUST_DO" && !task.isCompleted;
              return (
                <li
                  key={task.id}
                  className={`card-hover flex items-center gap-3 rounded-3xl border p-4 sm:p-5 ${
                    mustDo
                      ? "border-rose-400/40 bg-gradient-to-l from-rose-500/20 to-rose-500/5 shadow-[0_10px_30px_rgba(225,29,72,.18)]"
                      : "border-white/10 bg-white/[0.04] hover:border-white/20"
                  } ${task.isCompleted ? "opacity-55" : ""}`}
                >
                  <form action={toggleTaskAction.bind(null, task.id)}>
                    <button
                      aria-label={task.isCompleted ? "برگرداندن کار" : "انجام شد"}
                      className={`transition hover:scale-110 ${task.isCompleted ? "text-emerald-400" : mustDo ? "text-rose-300 hover:text-emerald-300" : "text-zinc-500 hover:text-emerald-400"}`}
                    >
                      {task.isCompleted ? <CheckCircle2 className="h-7 w-7" /> : <Circle className="h-7 w-7" />}
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p className={`font-bold leading-7 ${task.isCompleted ? "line-through" : ""}`}>{task.title}</p>
                    <p className={`text-xs ${mustDo ? "font-bold text-rose-300" : "text-zinc-500"}`}>
                      {task.project ? `${task.project.icon} ${task.project.title}` : "بدون پروژه"}
                      {mustDo ? " · حتمی امروز 🔥" : task.priority === "HIGH" && !task.isCompleted ? " · مهم" : ""}
                      {task.waitingFor ? ` · منتظر: ${task.waitingFor}` : ""}
                      {task.isCompleted ? " · انجام شد 🎉" : ""}
                    </p>
                  </div>
                  {mustDo ? (
                    <span className="shrink-0 rounded-full bg-rose-600 px-3 py-1 text-xs font-black text-white">حتمی</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {/* افزودن سریع کار امروز */}
        <form
          id="quick-add-task"
          action={createTaskAction}
          className="mt-4 grid scroll-mt-24 gap-2.5 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center"
        >
          <input type="hidden" name="timeframe" value="DAILY" />
          <input name="title" required minLength={2} className={inputClass} placeholder="＋ کار امروز چیه؟" />
          <select name="projectId" className={`${inputClass} sm:w-44`} defaultValue="" aria-label="پروژه">
            <option value="">بدون پروژه</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.icon} {project.title}
              </option>
            ))}
          </select>
          <select name="priority" className={`${inputClass} sm:w-32`} defaultValue="HIGH" aria-label="اولویت">
            <option value="MUST_DO">🔥 حتمی</option>
            <option value="HIGH">مهم</option>
            <option value="NORMAL">معمولی</option>
            <option value="LOW">کم</option>
          </select>
          <button className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-emerald-950 shadow-[0_8px_24px_rgba(34,197,94,.4)] transition hover:bg-emerald-400">
            <Plus className="h-4 w-4" /> کار امروز
          </button>
        </form>
      </section>

      {/* تایم‌لاین روز + ساعت‌های شلوغ هفته */}
      <div className="mt-9 grid gap-5 xl:grid-cols-[2fr_1fr]">
        <section
          className="animate-rise rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 sm:p-6"
          style={{ animationDelay: "260ms" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-black">
              <CalendarClock className="h-5 w-5 text-sky-400" /> روز تو
            </h2>
            <span className="text-xs text-zinc-500">
              {timeline.length > 0
                ? `${formatNumber(timeline.length)} بلوک${nowTaskId ? ` · الان: ${timeline.find((t) => t.id === nowTaskId)?.title}` : " · همه انجام شد 🎉"}`
                : "بلوکی برای امروز نیست"}
            </span>
          </div>

          {timeline.length === 0 ? (
            <div className="mt-5 rounded-3xl border border-dashed border-white/15 p-7 text-center">
              <p className="text-sm text-zinc-400">روزت خالیه 🌤️ یه کار به امروز اضافه کن تا تایم‌لاینت ساخته بشه.</p>
              <Link
                href="/planner?tab=DAILY"
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-black text-white transition hover:bg-sky-400"
              >
                <Plus className="h-4 w-4" /> افزودن کار امروز
              </Link>
            </div>
          ) : (
            <div className="no-scrollbar -mx-1 mt-5 flex gap-2.5 overflow-x-auto px-1 pb-1">
              {timeline.map((task, i) => {
                const isNow = task.id === nowTaskId;
                const time = taskTime(task.dueDate);
                return (
                  <div
                    key={task.id}
                    className={`animate-rise min-w-[10rem] flex-1 rounded-2xl p-3.5 text-white shadow-lg transition duration-300 hover:-translate-y-1 ${
                      task.isCompleted ? "opacity-45 saturate-50" : ""
                    } ${isNow ? "ring-2 ring-rose-400 ring-offset-2 ring-offset-transparent" : ""}`}
                    style={{
                      background: `linear-gradient(150deg, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}bb)`,
                      animationDelay: `${300 + i * 70}ms`,
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold opacity-90">
                      <span>{time ?? (task.priority === "MUST_DO" ? "🔥 حتمی" : task.priority === "HIGH" ? "مهم" : "امروز")}</span>
                      {isNow ? (
                        <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black">● الان</span>
                      ) : task.isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : null}
                    </div>
                    <p className={`mt-2 text-sm font-black leading-6 ${task.isCompleted ? "line-through" : ""}`}>
                      {task.title}
                    </p>
                    <p className="mt-1 truncate text-[11px] opacity-85">
                      {task.project ? `${task.project.icon} ${task.project.title}` : "بدون پروژه"}
                      {task.isCompleted ? " · انجام شد" : isNow ? " · در حال انجام" : " · در صف"}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="animate-rise rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 sm:p-6"
          style={{ animationDelay: "330ms" }}
        >
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Target className="h-5 w-5 text-amber-400" /> ساعت‌های شلوغ هفته
          </h2>
          <div className="mt-6 flex h-32 items-end gap-2" dir="rtl">
            {weekDays.map((day, i) => (
              <div key={day.label + i} className="flex flex-1 flex-col items-center gap-1.5">
                <span className={`text-[11px] font-black ${day.isToday ? "text-rose-400" : "opacity-60"}`}>
                  {day.count > 0 ? formatNumber(day.count) : ""}
                </span>
                <div className="flex h-20 w-full items-end overflow-hidden rounded-lg bg-white/[0.05]">
                  <div
                    className="animate-bar w-full rounded-lg transition-all duration-700"
                    style={{
                      height: `${Math.max(day.count === 0 ? 6 : 18, (day.count / maxWeekCount) * 100)}%`,
                      background: day.isToday
                        ? "linear-gradient(180deg,#fb7185,#e11d48)"
                        : `linear-gradient(180deg, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}88)`,
                      animationDelay: `${380 + i * 60}ms`,
                      opacity: day.count === 0 ? 0.35 : 1,
                    }}
                  />
                </div>
                <span className={`text-[11px] ${day.isToday ? "font-black text-rose-400" : "opacity-60"}`}>
                  {day.isToday ? "امروز" : day.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-[11px] leading-5 text-zinc-500">
            <Dumbbell className="h-3.5 w-3.5 shrink-0" />
            عادت‌های امروز: ورزش {todayHabit?.workoutDone ? "✅" : "⏳"} · رژیم{" "}
            {todayHabit?.dietStatus === "GREEN" ? "🟢" : todayHabit?.dietStatus === "YELLOW" ? "🟡" : todayHabit?.dietStatus === "RED" ? "🔴" : "⏳"} · آب{" "}
            {formatNumber(waterCups)}/{formatNumber(8)}
          </p>
        </section>
      </div>


      {/* میانبرهای سریع */}
      <section className="animate-rise mt-8" style={{ animationDelay: "360ms" }} aria-label="میانبرهای سریع">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <a
            href="#quick-add-task"
            className="card-hover flex items-center gap-2.5 rounded-3xl border border-rose-400/30 bg-gradient-to-l from-rose-500/20 to-white/[0.03] p-4 font-black"
          >
            <ClipboardPlus className="h-6 w-6 shrink-0 text-rose-400" /> کار جدید
          </a>
          <Link
            href="/finance?tab=transactions"
            className="card-hover flex items-center gap-2.5 rounded-3xl border border-violet-400/30 bg-gradient-to-l from-violet-500/20 to-white/[0.03] p-4 font-black"
          >
            <Wallet className="h-6 w-6 shrink-0 text-violet-400" /> ثبت تراکنش
          </Link>
          <Link
            href="/fitness"
            className="card-hover flex items-center gap-2.5 rounded-3xl border border-emerald-400/30 bg-gradient-to-l from-emerald-500/20 to-white/[0.03] p-4 font-black"
          >
            <Scale className="h-6 w-6 shrink-0 text-emerald-400" /> ثبت وزن
          </Link>
          <div className="card-hover flex items-center rounded-3xl border border-teal-400/30 bg-gradient-to-l from-teal-500/20 to-white/[0.03] p-2">
            <NewProjectButton />
          </div>
        </div>
      </section>

      {/* عادت‌های امروز تعاملی + روند هفته */}
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section
          className="animate-rise rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 sm:p-6"
          style={{ animationDelay: "400ms" }}
        >
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Activity className="h-5 w-5 text-emerald-400" /> عادت‌های امروز
            <span className="text-xs font-bold text-zinc-500">{formatNumber(habitsDone)} از {formatNumber(3)} کامل</span>
          </h2>
          <div className="mt-4 grid gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3.5">
              <GlassWater className="h-6 w-6 shrink-0 text-sky-400" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">آب: {formatNumber(waterCups)} از {formatNumber(8)} لیوان</p>
                <div className="mt-1.5 flex gap-1">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 flex-1 rounded-full transition-all duration-500 ${i < waterCups ? "bg-sky-400 shadow-[0_0_8px_#38bdf8]" : "bg-white/10"}`}
                    />
                  ))}
                </div>
              </div>
              <form action={updateHabitAction}>
                <input type="hidden" name="waterDelta" value="-1" />
                <button aria-label="کم کردن آب" className="h-10 w-10 rounded-xl bg-white/5 text-xl font-black hover:bg-white/10">−</button>
              </form>
              <form action={updateHabitAction}>
                <input type="hidden" name="waterDelta" value="1" />
                <button aria-label="اضافه کردن آب" className="h-10 w-10 rounded-xl bg-sky-500 text-xl font-black text-sky-950 shadow-[0_6px_16px_rgba(14,165,233,.5)] hover:bg-sky-400">+</button>
              </form>
            </div>

            <form action={updateHabitAction}>
              <input type="hidden" name="workoutDone" value={todayHabit?.workoutDone ? "0" : "1"} />
              <button
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 font-extrabold transition ${
                  todayHabit?.workoutDone
                    ? "bg-emerald-500 text-emerald-950 shadow-[0_0_24px_rgba(34,197,94,.45)]"
                    : "bg-white/5 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Dumbbell className="h-5 w-5" />
                {todayHabit?.workoutDone ? "ورزش امروز انجام شد ✅" : "ورزش امروز رو انجام دادم"}
              </button>
            </form>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-zinc-300">
                <UtensilsCrossed className="h-4 w-4 text-amber-400" /> تغذیه امروز
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "GREEN", label: "🟢 سالم", classes: "bg-emerald-500/25 text-emerald-200 ring-emerald-400" },
                    { value: "YELLOW", label: "🟡 متوسط", classes: "bg-amber-500/25 text-amber-200 ring-amber-400" },
                    { value: "RED", label: "🔴 ضعیف", classes: "bg-red-500/25 text-red-200 ring-red-400" },
                  ] as const
                ).map((diet) => (
                  <form key={diet.value} action={updateHabitAction}>
                    <input type="hidden" name="dietStatus" value={diet.value} />
                    <button
                      className={`w-full rounded-2xl px-2 py-2.5 text-sm font-extrabold transition ${
                        todayHabit?.dietStatus === diet.value ? `${diet.classes} ring-2` : "bg-white/5 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {diet.label}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          className="animate-rise rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 sm:p-6"
          style={{ animationDelay: "440ms" }}
        >
          <h2 className="flex items-center gap-2 text-lg font-black">
            <TrendingUp className="h-5 w-5 text-teal-400" /> روند پیشرفت هفته
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            کارهای انجام‌شده در ۷ روز اخیر · مجموع {formatNumber(doneTrend.reduce((sum, d) => sum + d.count, 0))} کار
          </p>
          <div className="mt-6 flex h-36 items-end gap-2" dir="rtl">
            {doneTrend.map((day, i) => (
              <div key={day.label + i} className="flex flex-1 flex-col items-center gap-1.5">
                <span className={`text-[11px] font-black ${day.isToday ? "text-teal-300" : "opacity-60"}`}>
                  {day.count > 0 ? formatNumber(day.count) : ""}
                </span>
                <div className="flex h-24 w-full items-end overflow-hidden rounded-lg bg-white/[0.05]">
                  <div
                    className="animate-bar w-full rounded-lg transition-all duration-700"
                    style={{
                      height: `${Math.max(day.count === 0 ? 6 : 18, (day.count / maxDone) * 100)}%`,
                      background: day.isToday
                        ? "linear-gradient(180deg,#2dd4bf,#0d9488)"
                        : `linear-gradient(180deg, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}, ${TIMELINE_COLORS[i % TIMELINE_COLORS.length]}88)`,
                      animationDelay: `${460 + i * 60}ms`,
                      opacity: day.count === 0 ? 0.35 : 1,
                    }}
                  />
                </div>
                <span className={`text-[11px] ${day.isToday ? "font-black text-teal-300" : "opacity-60"}`}>{day.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* پروژه‌های فعال */}
      {projectCards.length > 0 ? (
        <section className="animate-rise mt-8" style={{ animationDelay: "480ms" }}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-black">
              <FolderKanban className="h-5 w-5 text-teal-400" /> پروژه‌های فعال
            </h2>
            <Link href="/projects" className="text-xs font-bold text-teal-300 hover:text-teal-200">
              همه پروژه‌ها ←
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {projectCards.map((project, i) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="card-hover animate-rise rounded-3xl border border-white/10 bg-white/[0.04] p-5"
                style={{ animationDelay: `${520 + i * 70}ms` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate font-black">
                    {project.icon} {project.title}
                  </p>
                  <span className="shrink-0 text-lg font-black" style={{ color: project.color }}>
                    {formatNumber(project.percent)}٪
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="animate-fill h-full rounded-full transition-all duration-700"
                    style={{ width: `${project.percent}%`, background: project.color }}
                  />
                </div>
                <p className="mt-2.5 truncate text-xs text-zinc-400">
                  {project.nextStep ? `قدم بعدی: ${project.nextStep.title}` : "همه قدم‌ها انجام شده 🎉"}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* فعالیت اخیر ایجنت‌ها */}
      <section
        className="animate-rise mt-8 rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 sm:p-6"
        style={{ animationDelay: "560ms" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Bot className="h-5 w-5 text-violet-400" /> فعالیت اخیر ایجنت‌ها
          </h2>
          <Link href="/agents" className="text-xs font-bold text-violet-300 hover:text-violet-200">
            هاب ایجنت‌ها ←
          </Link>
        </div>
        {agentActivity.length === 0 ? (
          <p className="mt-4 text-sm leading-7 text-zinc-400">
            هنوز فعالیتی ثبت نشده؛ از هاب ایجنت‌ها کلید بساز و ایجنت‌هات رو وصل کن تا کارهاشون اینجا دیده بشه 🤖
          </p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {agentActivity.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm">
                <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-black text-violet-300">
                  {log.agentName}
                </span>
                <span className="min-w-0 flex-1 leading-6">{log.summary}</span>
                <span className="text-[11px] text-zinc-500">
                  {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* بستن روز */}
      {openCount > 0 ? (
        <section className="animate-rise mt-8" style={{ animationDelay: "400ms" }}>
          <details className="group rounded-[2rem] border border-indigo-400/25 bg-gradient-to-l from-indigo-500/15 to-white/[0.03] p-5 sm:p-6">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2.5 font-black">
                <MoonStar className="h-6 w-6 text-indigo-300" />
                بستن روز
                <span className="text-xs font-medium text-zinc-400">
                  {formatNumber(openCount)} کار انجام‌نشده به فردا منتقل می‌شود
                </span>
              </span>
              <span className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-black text-white shadow-[0_8px_24px_rgba(99,102,241,.45)] transition group-open:opacity-60">
                بستن روز 🌙
              </span>
            </summary>
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
              <p className="flex-1 text-sm leading-7 text-zinc-300">
                مطمئنی؟ کارهای روزانه انجام‌نشده حذف نمی‌شن، فقط موعدشون یک روز جلو می‌ره تا فردا دوباره جلوت باشن.
              </p>
              <form action={closeDayAction}>
                <button className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-black text-white shadow-[0_8px_24px_rgba(225,29,72,.4)] transition hover:bg-rose-500">
                  آره، ببند و منتقل کن
                </button>
              </form>
            </div>
          </details>
        </section>
      ) : null}
    </Shell>
  );
}
