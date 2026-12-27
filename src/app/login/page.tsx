import { redirect } from "next/navigation";
import { Rocket } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { dualDate } from "@/lib/format";
import { loginAction } from "@/app/actions";
import { inputClass, labelClass } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getSessionUser()) redirect("/");
  const { error } = await searchParams;
  const { jalali, gregorian } = dualDate();

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-[0_0_60px_rgba(34,197,94,.15)]">
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
            <Rocket className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-black">سیستم عامل شخصی <span className="text-emerald-400">۲۰۲۷</span></h1>
          <p className="mt-1 text-xs text-zinc-400">
            {jalali} · <span dir="ltr">{gregorian}</span>
          </p>
        </div>
        {error ? (
          <p className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-center text-sm font-semibold text-red-300">
            نام کاربری یا رمز اشتباهه؛ دوباره تلاش کن.
          </p>
        ) : null}
        <form action={loginAction} className="mt-5 space-y-4">
          <div>
            <label className={labelClass}>نام کاربری</label>
            <input name="username" required autoComplete="username" dir="ltr" className={`${inputClass} text-left`} placeholder="navid" />
          </div>
          <div>
            <label className={labelClass}>رمز عبور</label>
            <input name="password" type="password" required autoComplete="current-password" dir="ltr" className={`${inputClass} text-left`} placeholder="••••••••" />
          </div>
          <button className="w-full rounded-2xl bg-emerald-500 py-3 font-extrabold text-emerald-950 shadow-[0_0_24px_rgba(34,197,94,.4)] transition hover:bg-emerald-400">
            ورود 🚀
          </button>
        </form>
        <p className="mt-4 text-center text-[11px] leading-5 text-zinc-500">
          ورود اول با رمزهای سید انجام می‌شه؛ بعد از راه‌اندازی حتماً عوضشون کن.
        </p>
      </div>
    </main>
  );
}
