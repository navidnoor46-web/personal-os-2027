import Link from "next/link";
import { Bot, CalendarDays, Dumbbell, FolderKanban, LayoutDashboard, LogOut, Wallet } from "lucide-react";
import { dualDate } from "@/lib/format";
import { logoutAction } from "@/app/actions";
import type { SessionUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";

export function ProgressRing({ percent, size = 92 }: { percent: number; size?: number }) {
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#22c55e"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (percent / 100) * c}
          style={{ filter: "drop-shadow(0 0 8px rgba(34,197,94,.8))", transition: "stroke-dashoffset .8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xl font-black">{percent.toLocaleString("fa-IR")}٪</div>
          <div className="text-[10px] text-zinc-400">پیشرفت ۲۰۲۷</div>
        </div>
      </div>
    </div>
  );
}

export function ProgressBar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="h-3 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${percent}%`, background: color, boxShadow: `0 0 18px ${color}` }}
      />
    </div>
  );
}

const nav: { key: string; label: string; icon: typeof LayoutDashboard; href: string; soon?: string }[] = [
  { key: "dashboard", label: "داشبورد امروز", icon: LayoutDashboard, href: "/" },
  { key: "projects", label: "پروژه‌ها", icon: FolderKanban, href: "/#projects" },
  { key: "planner", label: "برنامه‌ریزی", icon: CalendarDays, href: "/planner" },
  { key: "agents", label: "اتوماسیون و ایجنت‌ها", icon: Bot, href: "/agents" },
  { key: "accounting", label: "حسابداری", icon: Wallet, href: "/finance" },
  { key: "fitness", label: "فیتنس", icon: Dumbbell, href: "/fitness" },
];

export function Shell({ user, children, active = "dashboard" }: { user: SessionUser; children: React.ReactNode; active?: string }) {
  const { jalali, gregorian } = dualDate();
  return (
    <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-6">
      <aside className="sticky top-6 hidden h-fit w-60 shrink-0 rounded-3xl border border-white/10 bg-white/[0.04] p-4 lg:block">
        <Link href="/" className="block px-2">
          <div className="text-lg font-black">سیستم عامل شخصی <span className="text-emerald-400">۲۰۲۷</span></div>
          <div className="mt-1 text-xs text-zinc-400">{jalali}</div>
          <div dir="ltr" className="text-left text-[11px] text-zinc-500">{gregorian}</div>
        </Link>
        <nav className="mt-5 space-y-1">
          {nav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                active === item.key ? "bg-emerald-400/15 font-bold text-emerald-300" : "text-zinc-300 hover:bg-white/5"
              } ${item.soon ? "pointer-events-none opacity-50" : ""}`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
              {item.soon ? <span className="ms-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{item.soon}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="px-2 text-sm font-bold">{user.name}</div>
          <div className="px-2 text-xs text-zinc-500">
            {user.role === "OWNER" ? "مدیر اصلی" : "همراه"} · <span dir="ltr">@{user.username}</span>
          </div>
          <ThemeToggle className="mt-2 w-full" />
          <form action={logoutAction} className="mt-1">
            <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/5">
              <LogOut className="h-4 w-4" /> خروج
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>

      {/* منوی پایین موبایل */}
      <nav className="fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-3xl border border-white/10 bg-zinc-950/90 p-1.5 shadow-2xl backdrop-blur lg:hidden">
        {nav.filter((item) => ["dashboard","planner","accounting","fitness","agents"].includes(item.key)).map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10px] font-bold transition ${
              active === item.key ? "bg-emerald-400/15 text-emerald-300" : "text-zinc-400"
            }`}
          >
            <item.icon className="h-5 w-5" />
            {item.label.replace(" امروز", "").replace("اتوماسیون و ", "")}
          </Link>
        ))}
        <ThemeToggle className="flex-col !gap-0.5 !px-1 !py-2 !text-[10px] font-bold" />
      </nav>
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-emerald-400/60";
export const labelClass = "mb-1 block text-xs font-semibold text-zinc-400";
