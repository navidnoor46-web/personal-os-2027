import Link from "next/link";
import { AlertTriangle, CheckCircle2, Circle, Clock, Lock, Plus, Trash2, Users } from "lucide-react";
import type { Task, TaskTimeframe } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleProjectsWhere, visibleTasksWhere } from "@/lib/projects";
import { dualDate, formatNumber } from "@/lib/format";
import { Shell, inputClass, labelClass } from "@/components/ui";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import {
  createTaskAction,
  deleteTaskAction,
  followUpTaskAction,
  toggleTaskAction,
  updateTaskAction,
} from "@/app/actions";

export const dynamic = "force-dynamic";

const TABS: { value: TaskTimeframe; label: string }[] = [
  { value: "DAILY", label: "امروز" },
  { value: "WEEKLY", label: "این هفته" },
  { value: "MONTHLY", label: "این ماه" },
];

const PRIORITY_LABEL: Record<string, string> = {
  LOW: "کم",
  NORMAL: "معمولی",
  HIGH: "مهم",
  MUST_DO: "⚠️ حتماً باید انجام شه",
};

export default async function PlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; project?: string }>;
}) {
  const user = await requireUser();
  const { tab, project: preselectProject } = await searchParams;
  const timeframe: TaskTimeframe = TABS.some((t) => t.value === tab)
    ? (tab as TaskTimeframe)
    : "DAILY";
  const { jalali, gregorian } = dualDate();

  const [tasks, waiting, projects] = await Promise.all([
    prisma.task.findMany({
      where: { ...visibleTasksWhere(user), timeframe },
      include: { project: { select: { title: true, icon: true } } },
      orderBy: [{ isCompleted: "asc" }, { priority: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.task.findMany({
      where: { ...visibleTasksWhere(user), waitingFor: { not: null }, isCompleted: false },
      include: { project: { select: { title: true, icon: true } } },
      orderBy: { lastFollowUp: "asc" },
    }),
    prisma.project.findMany({
      where: { ...visibleProjectsWhere(user), status: "ACTIVE" },
      select: { id: true, title: true, icon: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  const mustDo = tasks.filter((t) => t.priority === "MUST_DO" && !t.isCompleted);

  return (
    <Shell user={user} active="planner">
      <header>
        <p className="text-sm text-zinc-400">
          {jalali} <span dir="ltr" className="text-zinc-500">· {gregorian}</span>
        </p>
        <h1 className="mt-1 text-3xl font-black">برنامه‌ریزی 📅</h1>
      </header>

      {mustDo.length > 0 ? (
        <section className="mt-5 rounded-3xl border border-red-400/40 bg-red-500/10 p-4 shadow-[0_0_30px_rgba(239,68,68,.25)]">
          <h2 className="flex items-center gap-2 font-black text-red-300">
            <AlertTriangle className="h-5 w-5" /> حتماً باید {timeframe === "DAILY" ? "امروز" : timeframe === "WEEKLY" ? "این هفته" : "این ماه"} انجام شه!
          </h2>
          <ul className="mt-1.5 list-inside list-disc text-sm font-semibold text-red-100">
            {mustDo.map((t) => (
              <li key={t.id}>{t.title}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="mt-6 flex gap-2">
        {TABS.map((item) => (
          <Link
            key={item.value}
            href={`/planner?tab=${item.value}`}
            className={`rounded-2xl px-5 py-2.5 text-sm font-extrabold transition ${
              timeframe === item.value
                ? "bg-emerald-500 text-emerald-950 shadow-[0_0_20px_rgba(34,197,94,.4)]"
                : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="font-black">کار جدید</h2>
        <form action={createTaskAction} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="timeframe" value={timeframe} />
          <div className="sm:col-span-2 lg:col-span-3">
            <input name="title" required minLength={2} className={inputClass} placeholder="عنوان کار…" />
          </div>
          <div>
            <label className={labelClass}>اولویت</label>
            <select name="priority" className={inputClass} defaultValue="NORMAL">
              {Object.entries(PRIORITY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>پروژه مرتبط (اختیاری)</label>
            <select name="projectId" className={inputClass} defaultValue={preselectProject ?? ""}>
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>دسترسی</label>
            <select name="visibility" className={inputClass} defaultValue="SHARED">
              <option value="SHARED">مشترک</option>
              <option value="PRIVATE">خصوصی</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>سررسید</label>
            <JalaliDatePicker name="dueDate" />
          </div>
          <div>
            <label className={labelClass}>منتظر چه کسی/کجا؟ (اختیاری)</label>
            <input name="waitingFor" className={inputClass} placeholder="مثلاً اداره ثبت، آقای احمدی…" />
          </div>
          <div className="flex items-end">
            <button className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
              <Plus className="h-4 w-4" /> افزودن کار
            </button>
          </div>
        </form>
      </section>

      <section className="mt-5 space-y-2">
        {tasks.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-500">
            کاری توی این بازه نداری؛ یکی اضافه کن و شروع کن 🚀
          </div>
        ) : (
          tasks.map((task) => <TaskRow key={task.id} task={task} projects={projects} />)
        )}
      </section>

      <section className="mt-8 rounded-3xl border border-amber-400/25 bg-amber-400/5 p-5">
        <h2 className="flex items-center gap-2 text-lg font-black text-amber-200">
          <Clock className="h-5 w-5" /> منتظر پیگیری
        </h2>
        <p className="mt-1 text-xs text-zinc-500">کارهایی که دست بقیه‌ست؛ اگه بیشتر از ۵ روز از آخرین پیگیری بگذره قرمز می‌شن.</p>
        {waiting.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">فعلاً چیزی منتظر پیگیری نیست 🌿</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {waiting.map((task) => {
              const days = task.lastFollowUp
                ? Math.floor((Date.now() - task.lastFollowUp.getTime()) / 86400000)
                : null;
              const stale = days === null || days > 5;
              return (
                <li
                  key={task.id}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 ${
                    stale ? "border-red-400/40 bg-red-500/10" : "border-white/10 bg-black/20"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{task.title}</p>
                    <p className="text-xs text-zinc-400">
                      منتظر: {task.waitingFor}
                      {task.project ? ` · ${task.project.icon} ${task.project.title}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      stale ? "bg-red-500/20 text-red-300" : "bg-white/5 text-zinc-400"
                    }`}
                  >
                    {days === null
                      ? "⚠️ هنوز پیگیری نشده"
                      : stale
                        ? `⚠️ ${formatNumber(days)} روزه پیگیری نشده`
                        : `${formatNumber(days)} روز پیش پیگیری شد`}
                  </span>
                  <form action={followUpTaskAction.bind(null, task.id)}>
                    <button className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-300">
                      ثبت پیگیری امروز
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Shell>
  );
}

function TaskRow({
  task,
  projects,
}: {
  task: Task & { project: { title: string; icon: string } | null };
  projects: { id: string; title: string; icon: string }[];
}) {
  const isMustDo = task.priority === "MUST_DO" && !task.isCompleted;
  return (
    <article
      className={`rounded-2xl border px-4 py-3 ${
        isMustDo
          ? "border-red-400/50 bg-red-500/10 shadow-[0_0_20px_rgba(239,68,68,.2)]"
          : task.isCompleted
            ? "border-emerald-400/20 bg-emerald-400/5"
            : "border-white/10 bg-white/[0.04]"
      }`}
    >
      <div className="flex items-center gap-3">
        <form action={toggleTaskAction.bind(null, task.id)}>
          <button aria-label="تیک کار" className={task.isCompleted ? "text-emerald-400" : "text-zinc-500 hover:text-emerald-400"}>
            {task.isCompleted ? <CheckCircle2 className="h-6 w-6" /> : <Circle className="h-6 w-6" />}
          </button>
        </form>
        <div className="min-w-0 flex-1">
          <p className={`font-semibold ${task.isCompleted ? "text-zinc-500 line-through" : ""}`}>
            {isMustDo ? "⚠️ " : ""}{task.title}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>{PRIORITY_LABEL[task.priority]}</span>
            {task.project ? <span>{task.project.icon} {task.project.title}</span> : null}
            {task.dueDate ? (
              <span>سررسید: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(task.dueDate)}</span>
            ) : null}
            {task.waitingFor ? <span>منتظر: {task.waitingFor}</span> : null}
            <span className="inline-flex items-center gap-0.5">
              {task.visibility === "PRIVATE" ? <Lock className="h-3 w-3" /> : <Users className="h-3 w-3" />}
              {task.visibility === "PRIVATE" ? "خصوصی" : "مشترک"}
            </span>
          </p>
        </div>
        <form action={deleteTaskAction.bind(null, task.id)}>
          <button aria-label="حذف کار" className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
            <Trash2 className="h-4 w-4" />
          </button>
        </form>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-bold text-zinc-500 hover:text-emerald-300">ویرایش</summary>
        <form action={updateTaskAction.bind(null, task.id)} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <input name="title" required defaultValue={task.title} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>بازه</label>
            <select name="timeframe" defaultValue={task.timeframe} className={inputClass}>
              {TABS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>اولویت</label>
            <select name="priority" defaultValue={task.priority} className={inputClass}>
              {Object.entries(PRIORITY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>پروژه</label>
            <select name="projectId" defaultValue={task.projectId ?? ""} className={inputClass}>
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>دسترسی</label>
            <select name="visibility" defaultValue={task.visibility} className={inputClass}>
              <option value="SHARED">مشترک</option>
              <option value="PRIVATE">خصوصی</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>سررسید</label>
            <JalaliDatePicker name="dueDate" defaultValue={task.dueDate ? task.dueDate.toISOString().slice(0, 10) : ""} />
          </div>
          <div>
            <label className={labelClass}>منتظر پیگیری از</label>
            <input name="waitingFor" defaultValue={task.waitingFor ?? ""} className={inputClass} />
          </div>
          <div className="flex items-end">
            <button className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
              ذخیره
            </button>
          </div>
        </form>
      </details>
    </article>
  );
}
