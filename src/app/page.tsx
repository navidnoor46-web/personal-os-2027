import { Bot, CalendarDays, CheckCircle2, Flame, Rocket } from "lucide-react";
import { dualDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const starterProjects = [
  { icon: "🐄", title: "دامداری داشتی پرتولید", next: "تحقیق بازار و برآورد هزینه اولیه", color: "#22c55e" },
  { icon: "🛍️", title: "فروشگاه ایوسا", next: "مرتب‌سازی کاتالوگ محصولات", color: "#f59e0b" },
  { icon: "🤖", title: "کانال‌های اتومات تلگرام", next: "صف تأیید و زمان‌بندی انتشار", color: "#38bdf8" },
];

const phases = [
  "فاز ۱ — زیرساخت و اسکیمای دیتابیس ✅",
  "فاز ۲ — داشبورد انگیزشی و پروژه‌های نامحدود",
  "فاز ۳ — برنامه‌ریز هوشمند و مرکز اتوماسیون ایجنت‌ها",
  "فاز ۴ — حسابداری سبک و فیتنس",
  "فاز ۵ — PWA، داکر پروداکشن و پل پیامک اندروید",
];

export default function HomePage() {
  const { jalali, gregorian } = dualDate();

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm text-zinc-400">
            <CalendarDays className="h-4 w-4" />
            {jalali}
            <span dir="ltr" className="text-zinc-500">· {gregorian}</span>
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
            سیستم عامل شخصی <span className="text-emerald-400">۲۰۲۷</span>
          </h1>
          <p className="mt-2 max-w-xl text-zinc-400">
            اول پروژه‌ها و پیشرفت، بعد برنامه‌ریزی و ایجنت‌ها. حسابداری و فیتنس سر جایشان هستند،
            ولی قلب این سیستم «قدم بعدی» هر پروژه است.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-emerald-300">
          <Flame className="h-5 w-5" />
          <div className="text-sm">
            <div className="font-bold">فاز ۱ آماده است</div>
            <div className="text-emerald-200/70">زیرساخت و دیتابیس ساخته شد</div>
          </div>
        </div>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {starterProjects.map((project) => (
          <article
            key={project.title}
            className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_0_40px_rgba(0,0,0,0.35)]"
          >
            <div className="text-3xl">{project.icon}</div>
            <h2 className="mt-3 text-lg font-extrabold">{project.title}</h2>
            <p className="mt-1 text-sm text-zinc-400">قدم بعدی:</p>
            <p className="mt-0.5 font-semibold text-zinc-100">{project.next}</p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full w-[8%] rounded-full transition-all duration-700"
                style={{ background: project.color, boxShadow: `0 0 16px ${project.color}` }}
              />
            </div>
            <p className="mt-2 text-xs text-zinc-500">پیشرفت وزن‌دار در فاز ۲ زنده می‌شود</p>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-extrabold">
            <Rocket className="h-5 w-5 text-emerald-400" /> نقشه راه ساخت
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-300">
            {phases.map((phase) => (
              <li key={phase} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                {phase}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-extrabold">
            <Bot className="h-5 w-5 text-sky-400" /> آماده برای ایجنت‌ها
          </h2>
          <p className="mt-3 text-sm leading-7 text-zinc-300">
            از همین فاز اول، مدل‌های کلید API ایجنت، لاگ فعالیت، وب‌هوک، پیامک بانکی و
            پروژه‌های وزن‌دار در دیتابیس تعریف شده‌اند تا در فاز ۳ API ایجنت‌ها بدون بازطراحی
            روی همین پایه سوار شود.
          </p>
        </div>
      </section>
    </main>
  );
}
