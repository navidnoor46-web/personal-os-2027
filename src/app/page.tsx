import Link from "next/link";
import { AlertTriangle, CheckCircle2, Circle, Flame, GlassWater, Hourglass, Plus, Receipt, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { dualDate, formatNumber, formatToman } from "@/lib/format";
import { Shell, inputClass } from "@/components/ui";
import { createTaskAction, toggleTaskAction } from "@/app/actions";
import { financeSummary, habitDate } from "@/lib/finance";
import { getWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

const PRIORITY_ORDER: Record<string, number> = { MUST_DO: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
const DAY_MS = 24 * 60 * 60 * 1000;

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

export default async function HomePage() {
  const user = await requireUser();

  const [dailyTasks, projects, nearestInstallment, oldestWaiting, finance, todayHabit, weather] =
    await Promise.all([
      prisma.task.findMany({
        where: { ...visibleTasksWhere(user), timeframe: "DAILY" },
        include: { project: { select: { title: true, icon: true } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.project.findMany({
        where: { ...visibleProjectsWhere(user), status: "ACTIVE" },
        select: { id: true, title: true, icon: true },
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
        take: 1,
      }),
      financeSummary(user.id),
      prisma.dailyHabit.findUnique({
        where: { userId_date: { userId: user.id, date: habitDate() } },
      }),
      getWeather(),
    ]);

  const tasks = [...dailyTasks].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    return (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);
  });
  const doneCount = tasks.filter((t) => t.isCompleted).length;
  const todayPercent = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  const { jalali, gregorian } = dualDate();
  const waiting = oldestWaiting[0] ?? null;
  const waitingDays = waiting
    ? Math.max(0, Math.floor((Date.now() - (waiting.lastFollowUp ?? waiting.createdAt).getTime()) / DAY_MS))
    : 0;
  const installmentDays = nearestInstallment?.nextDueDate ? daysUntil(nearestInstallment.nextDueDate) : null;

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
                  : `امروز ${formatNumber(tasks.length - doneCount)} کار مهم مونده. آروم و با تمرکز جلو برو.`}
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
              className="grid h-28 w-28 place-items-center rounded-full shadow-[0_14px_30px_rgba(15,23,42,.25)]"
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
      </header>

      {/* کارهای مهم امروز */}
      <section className="animate-rise mt-8" style={{ animationDelay: "90ms" }}>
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
          action={createTaskAction}
          className="mt-4 grid gap-2.5 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center"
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

      {/* یادآورها */}
      <section className="animate-rise mt-9" style={{ animationDelay: "180ms" }}>
        <h2 className="text-xl font-black">⏰ یادآورها</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {nearestInstallment ? (
            <Link
              href="/finance?tab=installments"
              className="rounded-3xl border border-amber-400/30 bg-gradient-to-b from-amber-500/15 to-white/[0.03] p-5 card-hover hover:border-amber-400/50"
            >
              <Receipt className="h-6 w-6 text-amber-300" />
              <p className="mt-2.5 font-black">{nearestInstallment.title}</p>
              <p className="mt-1 text-xs leading-6 text-amber-200">
                {installmentDays === null
                  ? "تاریخ سررسید ثبت نشده"
                  : installmentDays < 0
                    ? `${formatNumber(Math.abs(installmentDays))} روز از سررسید گذشته!`
                    : installmentDays === 0
                      ? "امروز سررسیده!"
                      : `${formatNumber(installmentDays)} روز دیگه سررسیده`}
                {" · "}
                {formatToman(nearestInstallment.monthlyAmount.toString())}
              </p>
            </Link>
          ) : null}

          {waiting ? (
            <Link
              href="/planner"
              className="rounded-3xl border border-pink-400/30 bg-gradient-to-b from-pink-500/15 to-white/[0.03] p-5 card-hover hover:border-pink-400/50"
            >
              <Hourglass className="h-6 w-6 text-pink-300" />
              <p className="mt-2.5 font-black">منتظر پیگیری</p>
              <p className="mt-1 text-xs leading-6 text-pink-200">
                {waiting.waitingFor}
                {waiting.project ? ` · ${waiting.project.icon} ${waiting.project.title}` : ""}
                {" · "}
                {waitingDays === 0 ? "امروز پیگیری شده" : `${formatNumber(waitingDays)} روز از آخرین پیگیری گذشته`}
              </p>
            </Link>
          ) : null}

          <Link
            href="/fitness"
            className="rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-emerald-500/15 to-white/[0.03] p-5 card-hover hover:border-emerald-400/50"
          >
            <GlassWater className="h-6 w-6 text-emerald-300" />
            <p className="mt-2.5 font-black">آب امروز</p>
            <p className="mt-1 text-xs leading-6 text-emerald-200">
              {formatNumber(todayHabit?.waterCups ?? 0)} از {formatNumber(8)} لیوان
              {(todayHabit?.waterCups ?? 0) >= 8 ? " · کامل شد 🎉" : " · یه لیوان دیگه؟"}
            </p>
          </Link>

          <Link
            href="/finance"
            className="rounded-3xl border border-violet-400/30 bg-gradient-to-b from-violet-500/15 to-white/[0.03] p-5 card-hover hover:border-violet-400/50"
          >
            <Wallet className="h-6 w-6 text-violet-300" />
            <p className="mt-2.5 font-black">دارایی خالص</p>
            <p className="mt-1 text-xs leading-6 text-violet-200">{formatToman(finance.netWorth)}</p>
          </Link>

          {finance.smsNeedsReview > 0 ? (
            <Link
              href="/finance?tab=transactions"
              className="rounded-3xl border border-red-400/40 bg-gradient-to-b from-red-500/20 to-white/[0.03] p-5 card-hover hover:border-red-400/60"
            >
              <AlertTriangle className="h-6 w-6 text-red-300" />
              <p className="mt-2.5 font-black">پیامک نیازمند بررسی</p>
              <p className="mt-1 text-xs leading-6 text-red-200">
                {formatNumber(finance.smsNeedsReview)} پیامک بانکی منتظر تأیید توست
              </p>
            </Link>
          ) : null}
        </div>
      </section>
    </Shell>
  );
}
