import { Dumbbell, GlassWater, Scale, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { habitDate } from "@/lib/finance";
import { formatNumber } from "@/lib/format";
import { Shell, inputClass, labelClass } from "@/components/ui";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { WeightChart } from "@/components/weight-chart";
import { deleteWeightAction, logWeightAction, updateHabitAction } from "@/app/actions";

export const dynamic = "force-dynamic";

const DIET = [
  { value: "GREEN", label: "🟢 سالم", classes: "bg-emerald-400/15 text-emerald-300 ring-emerald-400" },
  { value: "YELLOW", label: "🟡 متوسط", classes: "bg-amber-400/15 text-amber-300 ring-amber-400" },
  { value: "RED", label: "🔴 ضعیف", classes: "bg-red-400/15 text-red-300 ring-red-400" },
] as const;

export default async function FitnessPage() {
  const user = await requireUser();
  const today = habitDate();
  const [weights, habit, recentHabits] = await Promise.all([
    prisma.weightLog.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
    prisma.dailyHabit.findUnique({ where: { userId_date: { userId: user.id, date: today } } }),
    prisma.dailyHabit.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 7,
    }),
  ]);

  const current = weights.length ? Number(weights[weights.length - 1].weightKg) : null;
  const chartData = weights.map((w) => ({
    date: w.date.toISOString(),
    label: new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric" }).format(w.date),
    weight: Number(w.weightKg),
  }));
  const workoutStreak = recentHabits.filter((h) => h.workoutDone).length;

  return (
    <Shell user={user} active="fitness">
      <header>
        <h1 className="text-3xl font-black">فیتنس 🏋️</h1>
        <p className="mt-1 text-sm text-zinc-400">
          ساده و سریع؛ وزن، ورزش، تغذیه و آب امروز رو با چند تیک ثبت کن.
          {workoutStreak > 0 ? ` این هفته ${formatNumber(workoutStreak)} روز ورزش کردی 💪` : ""}
        </p>
      </header>

      <section className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 lg:col-span-3">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Scale className="h-5 w-5 text-emerald-400" /> روند وزن
            {current ? <span className="text-emerald-300">— الان {formatNumber(current)} کیلو</span> : null}
          </h2>
          <div className="mt-4">
            <WeightChart data={chartData} current={current} />
          </div>
          <form action={logWeightAction} className="mt-5 flex flex-wrap items-end gap-2">
            <div>
              <label className={labelClass}>وزن امروز (کیلو)</label>
              <input name="weightKg" inputMode="decimal" required dir="ltr" className={`${inputClass} w-32 text-left`} placeholder="82.5" />
            </div>
            <div>
              <label className={labelClass}>تاریخ (اختیاری)</label>
              <JalaliDatePicker name="date" />
            </div>
            <button className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
              ثبت وزن
            </button>
          </form>
          {weights.length > 0 ? (
            <ul className="mt-4 space-y-1.5 text-sm">
              {[...weights].reverse().slice(0, 5).map((w) => (
                <li key={w.id} className="flex items-center gap-2 text-zinc-300">
                  <span className="font-bold">{formatNumber(w.weightKg.toString())} کیلو</span>
                  <span className="text-xs text-zinc-500">
                    {new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(w.date)}
                  </span>
                  <form action={deleteWeightAction.bind(null, w.id)} className="ms-auto">
                    <button aria-label="حذف" className="rounded-lg p-1 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 lg:col-span-2">
          <h2 className="text-lg font-black">عادت‌های امروز</h2>

          <form action={updateHabitAction} className="mt-4">
            <input type="hidden" name="workoutDone" value={habit?.workoutDone ? "0" : "1"} />
            <button
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 font-extrabold transition ${
                habit?.workoutDone
                  ? "bg-emerald-500 text-emerald-950 shadow-[0_0_24px_rgba(34,197,94,.45)]"
                  : "bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              <Dumbbell className="h-5 w-5" />
              {habit?.workoutDone ? "ورزش امروز انجام شد ✅" : "ورزش امروز رو انجام دادم"}
            </button>
          </form>

          <p className="mt-5 text-sm font-bold text-zinc-300">وضعیت تغذیه امروز</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {DIET.map((diet) => (
              <form key={diet.value} action={updateHabitAction}>
                <input type="hidden" name="dietStatus" value={diet.value} />
                <button
                  className={`w-full rounded-2xl px-2 py-3 text-sm font-extrabold transition ${
                    habit?.dietStatus === diet.value ? `${diet.classes} ring-2` : "bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {diet.label}
                </button>
              </form>
            ))}
          </div>

          <p className="mt-5 flex items-center gap-1.5 text-sm font-bold text-zinc-300">
            <GlassWater className="h-4 w-4 text-sky-400" /> لیوان آب امروز
          </p>
          <div className="mt-2 flex items-center gap-3">
            <form action={updateHabitAction}>
              <input type="hidden" name="waterDelta" value="-1" />
              <button className="h-11 w-11 rounded-2xl bg-white/5 text-xl font-black text-zinc-200 hover:bg-white/10" aria-label="کم کردن آب">
                −
              </button>
            </form>
            <div className="flex-1 text-center">
              <span className="text-3xl font-black text-sky-300">{formatNumber(habit?.waterCups ?? 0)}</span>
              <span className="block text-xs text-zinc-500">از ۸ لیوان</span>
              <div className="mx-auto mt-1.5 flex max-w-44 justify-center gap-1">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 flex-1 rounded-full ${i < (habit?.waterCups ?? 0) ? "bg-sky-400 shadow-[0_0_8px_#38bdf8]" : "bg-white/10"}`}
                  />
                ))}
              </div>
            </div>
            <form action={updateHabitAction}>
              <input type="hidden" name="waterDelta" value="1" />
              <button className="h-11 w-11 rounded-2xl bg-sky-500 text-xl font-black text-sky-950 hover:bg-sky-400" aria-label="اضافه کردن آب">
                +
              </button>
            </form>
          </div>

          {recentHabits.length > 0 ? (
            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-sm font-bold text-zinc-300">۷ روز اخیر</p>
              <ul className="mt-2 space-y-1.5 text-sm text-zinc-400">
                {recentHabits.map((h) => (
                  <li key={h.id} className="flex flex-wrap gap-x-3">
                    <span>{new Intl.DateTimeFormat("fa-IR", { weekday: "short", day: "numeric", month: "short" }).format(h.date)}</span>
                    <span>{h.workoutDone ? "🏋️ ورزش" : "—"}</span>
                    <span>{h.dietStatus === "GREEN" ? "🟢" : h.dietStatus === "YELLOW" ? "🟡" : h.dietStatus === "RED" ? "🔴" : ""}</span>
                    <span>💧 {formatNumber(h.waterCups)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>
    </Shell>
  );
}
