import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Circle, Lock, Plus, Trash2, Trophy, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { projectProgress, visibleProjectsWhere, PROJECT_COLORS, PROJECT_ICONS } from "@/lib/projects";
import { formatNumber, formatToman } from "@/lib/format";
import { ProgressBar, Shell, inputClass, labelClass } from "@/components/ui";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import {
  addStepAction,
  deleteProjectAction,
  deleteStepAction,
  toggleStepAction,
  updateProjectAction,
} from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { id, ...visibleProjectsWhere(user) },
    include: { steps: { orderBy: { order: "asc" } }, user: { select: { name: true } } },
  });
  if (!project) notFound();

  const progress = projectProgress(project.steps);
  const isOwner = project.userId === user.id;

  return (
    <Shell user={user}>
      <Link href="/" className="inline-flex items-center gap-1 text-sm font-bold text-zinc-400 hover:text-emerald-300">
        <ArrowRight className="h-4 w-4" /> برگشت به داشبورد
      </Link>

      <header className="mt-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-5xl">{project.icon}</div>
            <h1 className="mt-2 text-3xl font-black">{project.title}</h1>
            {project.description ? <p className="mt-1 max-w-xl text-zinc-400">{project.description}</p> : null}
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-1">
                {project.visibility === "PRIVATE" ? <Lock className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                {project.visibility === "PRIVATE" ? "خصوصی" : "مشترک"}
              </span>
              {project.category ? <span>{project.category}</span> : null}
              <span>صاحب پروژه: {project.user.name}</span>
              {project.budgetGoal ? <span>هدف بودجه: {formatToman(project.budgetGoal.toString())}</span> : null}
              {project.targetDate ? (
                <span>تاریخ هدف: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(project.targetDate)}</span>
              ) : null}
            </p>
          </div>
          <div className="text-center">
            <div className="text-5xl font-black" style={{ color: project.color, textShadow: `0 0 30px ${project.color}` }}>
              {progress.percent.toLocaleString("fa-IR")}٪
            </div>
            <div className="mt-1 text-xs text-zinc-500">
              {formatNumber(progress.doneWeight)} از {formatNumber(progress.totalWeight)} وزن · {formatNumber(progress.doneCount)} از {formatNumber(progress.totalCount)} قدم
            </div>
            {progress.milestone ? (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                {progress.milestone === 100 ? "کامل شد 🎉" : `نقطه عطف ${progress.milestone.toLocaleString("fa-IR")}٪`}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-5">
          <ProgressBar percent={progress.percent} color={project.color} />
        </div>
        {progress.nextStep ? (
          <p className="mt-3 text-sm">
            <span className="font-bold text-zinc-500">قدم بعدی: </span>
            <span className="font-extrabold text-emerald-300">{progress.nextStep.title}</span>
          </p>
        ) : null}
      </header>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
        <h2 className="text-lg font-black">قدم‌های پروژه</h2>
        <ul className="mt-4 space-y-2">
          {project.steps.map((step) => (
            <li
              key={step.id}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition ${
                step.isCompleted ? "border-emerald-400/20 bg-emerald-400/5" : "border-white/10 bg-black/20"
              }`}
            >
              <form action={toggleStepAction.bind(null, step.id)}>
                <button aria-label="تیک قدم" className={step.isCompleted ? "text-emerald-400" : "text-zinc-500 hover:text-emerald-400"}>
                  {step.isCompleted ? <CheckCircle2 className="h-6 w-6" /> : <Circle className="h-6 w-6" />}
                </button>
              </form>
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${step.isCompleted ? "text-zinc-500 line-through" : ""}`}>{step.title}</p>
                {step.completedAt ? (
                  <p className="text-xs text-zinc-500">
                    انجام شد: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(step.completedAt)}
                    {step.completedByAgent ? ` · توسط ایجنت ${step.completedByAgent}` : ""}
                  </p>
                ) : null}
              </div>
              <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-bold text-zinc-400">
                وزن {formatNumber(step.weight)}
              </span>
              <form action={deleteStepAction.bind(null, step.id)}>
                <button aria-label="حذف قدم" className="rounded-lg p-1.5 text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </form>
            </li>
          ))}
          {project.steps.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-zinc-500">
              هنوز قدمی نداره؛ اولین قدم رو پایین اضافه کن.
            </li>
          ) : null}
        </ul>

        <form action={addStepAction.bind(null, project.id)} className="mt-4 flex flex-wrap gap-2">
          <input name="title" required minLength={2} className={`${inputClass} min-w-52 flex-1`} placeholder="قدم جدید… مثلاً خرید تجهیزات" />
          <input name="weight" type="number" min={1} max={100} defaultValue={10} className={`${inputClass} w-24`} aria-label="وزن قدم" />
          <button className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
            <Plus className="h-4 w-4" /> افزودن قدم
          </button>
        </form>
        <p className="mt-2 text-xs text-zinc-500">وزن یعنی اهمیت قدم؛ قدم‌های سنگین‌تر درصد پیشرفت رو بیشتر جلو می‌برن.</p>
      </section>

      {isOwner ? (
        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-lg font-black">ویرایش پروژه</h2>
          <form action={updateProjectAction.bind(null, project.id)} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>عنوان</label>
              <input name="title" required defaultValue={project.title} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>توضیح</label>
              <textarea name="description" rows={2} defaultValue={project.description ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>آیکن</label>
              <select name="icon" defaultValue={project.icon} className={inputClass}>
                {PROJECT_ICONS.map((icon) => (
                  <option key={icon} value={icon}>{icon}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>رنگ</label>
              <select name="color" defaultValue={project.color} className={inputClass}>
                {PROJECT_COLORS.map((color) => (
                  <option key={color} value={color}>{color}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>دسته‌بندی</label>
              <input name="category" defaultValue={project.category ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>دسترسی</label>
              <select name="visibility" defaultValue={project.visibility} className={inputClass}>
                <option value="SHARED">مشترک</option>
                <option value="PRIVATE">خصوصی</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>وضعیت</label>
              <select name="status" defaultValue={project.status} className={inputClass}>
                <option value="ACTIVE">فعال</option>
                <option value="PAUSED">متوقف</option>
                <option value="COMPLETED">تمام‌شده</option>
                <option value="ARCHIVED">بایگانی</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>هدف بودجه (تومان)</label>
              <input name="budgetGoal" inputMode="numeric" defaultValue={project.budgetGoal?.toString() ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>تاریخ هدف</label>
              <JalaliDatePicker
                name="targetDate"
                defaultValue={project.targetDate ? project.targetDate.toISOString().slice(0, 10) : ""}
              />
            </div>
            <div className="flex items-end gap-2">
              <button className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
                ذخیره تغییرات
              </button>
            </div>
          </form>
          <form action={deleteProjectAction.bind(null, project.id)} className="mt-6 border-t border-white/10 pt-4">
            <button className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/30 px-4 py-2 text-sm font-bold text-red-300 transition hover:bg-red-500/10">
              <Trash2 className="h-4 w-4" /> حذف این پروژه
            </button>
          </form>
        </section>
      ) : null}
    </Shell>
  );
}
