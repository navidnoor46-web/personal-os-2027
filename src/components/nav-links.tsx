"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bot, CalendarDays, Dumbbell, FolderKanban, Home, Wallet } from "lucide-react";

const nav = [
  { key: "dashboard", label: "خانه", icon: Home, href: "/" },
  { key: "projects", label: "پروژه‌ها", icon: FolderKanban, href: "/projects" },
  { key: "planner", label: "برنامه‌ریز", icon: CalendarDays, href: "/planner" },
  { key: "accounting", label: "حسابداری", icon: Wallet, href: "/finance" },
  { key: "fitness", label: "فیتنس", icon: Dumbbell, href: "/fitness" },
  { key: "agents", label: "ایجنت‌ها", icon: Bot, href: "/agents" },
];

function activeKey(pathname: string, fallback: string) {
  if (pathname === "/") return "dashboard";
  const item = nav.find((n) => n.href !== "/" && pathname.startsWith(n.href));
  return item ? item.key : fallback;
}

/** لینک‌های ناوبری با بازخورد فوری: آیتم فعال همان لحظه کلیک عوض می‌شود
 *  و نوار پیشرفت باریک بالای صفحه تا رسیدن صفحه مقصد دیده می‌شود. */
export function NavLinks({ variant, fallbackActive }: { variant: "sidebar" | "bottom"; fallbackActive: string }) {
  const pathname = usePathname();
  const [pending, setPending] = useState<string | null>(null);

  // با رسیدن صفحه مقصد، وضعیت در انتظار پاک می‌شود.
  useEffect(() => {
    setPending(null);
  }, [pathname]);

  const current = pending ?? activeKey(pathname, fallbackActive);
  const items =
    variant === "bottom"
      ? nav.filter((item) => ["dashboard", "projects", "planner", "accounting", "agents"].includes(item.key))
      : nav;

  return (
    <>
      {pending ? (
        <div
          aria-hidden
          className="animate-nav-progress fixed inset-x-0 top-0 z-50 h-0.5 bg-gradient-to-l from-emerald-400 via-sky-400 to-amber-300"
        />
      ) : null}
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          prefetch
          aria-current={current === item.key ? "page" : undefined}
          onClick={() => {
            if (item.href !== pathname) setPending(item.key);
          }}
          className={
            variant === "sidebar"
              ? `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm ${
                  current === item.key
                    ? "bg-emerald-400/15 font-bold text-emerald-300"
                    : "text-zinc-300 hover:bg-white/5"
                }`
              : `flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10px] font-bold ${
                  current === item.key ? "bg-emerald-400/15 text-emerald-300" : "text-zinc-400"
                }`
          }
        >
          <item.icon className={variant === "sidebar" ? "h-4 w-4" : "h-5 w-5"} />
          {item.label}
        </Link>
      ))}
    </>
  );
}
