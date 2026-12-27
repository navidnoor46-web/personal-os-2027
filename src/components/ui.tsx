import Link from "next/link";
import { LogOut } from "lucide-react";
import { dualDate } from "@/lib/format";
import { logoutAction } from "@/app/actions";
import type { SessionUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavLinks } from "@/components/nav-links";

export function ProgressRing({ percent, size = 92, label = "پیشرفت ۲۰۲۷" }: { percent: number; size?: number; label?: string }) {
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
          style={{ transition: "stroke-dashoffset .45s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-xl font-black">{percent.toLocaleString("fa-IR")}٪</div>
          <div className="text-[10px] text-zinc-400">{label}</div>
        </div>
      </div>
    </div>
  );
}

export function ProgressBar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="h-3 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${percent}%`, background: color }}
      />
    </div>
  );
}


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
          <NavLinks variant="sidebar" fallbackActive={active} />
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
      <nav className="fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-3xl border border-white/10 bg-zinc-950/[0.97] p-1.5 shadow-lg lg:hidden">
        <NavLinks variant="bottom" fallbackActive={active} />
        <ThemeToggle className="flex-col !gap-0.5 !px-1 !py-2 !text-[10px] font-bold" />
      </nav>
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-emerald-400/60";
export const labelClass = "mb-1 block text-xs font-semibold text-zinc-400";
