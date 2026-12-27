import { Bot, KeyRound, Power, Trash2, Webhook } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { Shell, inputClass, labelClass } from "@/components/ui";
import { CreateKeyForm, TestWebhookButton, WebhookEventCheckboxes } from "@/components/agent-forms";
import {
  createWebhookAction,
  deleteAgentKeyAction,
  deleteWebhookAction,
  toggleAgentKeyAction,
  toggleWebhookAction,
} from "@/app/actions";

export const dynamic = "force-dynamic";

const faDateTime = (date: Date | null) =>
  date
    ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "—";

export default async function AgentsPage() {
  const user = await requireUser();
  const [keys, webhooks, logs] = await Promise.all([
    prisma.agentApiKey.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.webhookSubscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.agentActivityLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <Shell user={user} active="agents">
      <header>
        <h1 className="text-3xl font-black">اتوماسیون و ایجنت‌ها 🤖</h1>
        <p className="mt-1 max-w-2xl text-sm leading-7 text-zinc-400">
          کلید بساز و به ایجنت‌ها (Muse، ربات تلگرام، n8n…) بده تا پروژه و کار بسازن، قدم تیک بزنن و
          از وضعیتت باخبر بشن. سند خودکار API:{" "}
          <a href="/api/v1/agent/openapi.json" dir="ltr" className="font-mono text-xs text-sky-300 hover:underline">
            /api/v1/agent/openapi.json
          </a>
        </p>
        <pre dir="ltr" className="mt-3 overflow-x-auto rounded-2xl bg-black/40 p-4 text-left font-mono text-xs leading-6 text-zinc-300">
{`curl https://your-domain/api/v1/agent/summary \\
  -H "Authorization: Bearer agent_..."`}
        </pre>
      </header>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <KeyRound className="h-5 w-5 text-emerald-400" /> کلیدهای ایجنت
          </h2>
          <div className="mt-4">
            <CreateKeyForm />
          </div>
          <ul className="mt-5 space-y-2">
            {keys.map((key) => (
              <li key={key.id} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold">{key.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${key.isActive ? "bg-emerald-400/15 text-emerald-300" : "bg-red-400/15 text-red-300"}`}>
                    {key.isActive ? "فعال" : "غیرفعال"}
                  </span>
                  <span dir="ltr" className="font-mono text-xs text-zinc-500">{key.keyPrefix}…</span>
                  <span className="ms-auto flex gap-1">
                    <form action={toggleAgentKeyAction.bind(null, key.id)}>
                      <button aria-label="فعال/غیرفعال" className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-amber-300">
                        <Power className="h-4 w-4" />
                      </button>
                    </form>
                    <form action={deleteAgentKeyAction.bind(null, key.id)}>
                      <button aria-label="حذف کلید" className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </span>
                </div>
                <p className="mt-1 flex flex-wrap gap-1">
                  {key.scopes.map((scope) => (
                    <span key={scope} dir="ltr" className="rounded-full bg-sky-400/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      {scope}
                    </span>
                  ))}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  ساخته شد: {faDateTime(key.createdAt)} · آخرین استفاده: {faDateTime(key.lastUsedAt)}
                </p>
              </li>
            ))}
            {keys.length === 0 ? <li className="text-sm text-zinc-500">هنوز کلیدی نساختی.</li> : null}
          </ul>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Webhook className="h-5 w-5 text-sky-400" /> وب‌هوک‌های خروجی
          </h2>
          <p className="mt-1 text-xs leading-6 text-zinc-500">
            هنگام رویداد، یک POST با امضای HMAC-SHA256 در هدر{" "}
            <span dir="ltr" className="font-mono">x-webhook-signature</span> به آدرست فرستاده می‌شه.
          </p>
          <form action={createWebhookAction} className="mt-4 space-y-3">
            <div>
              <label className={labelClass}>نام</label>
              <input name="name" required className={inputClass} placeholder="مثلاً ربات تلگرام" />
            </div>
            <div>
              <label className={labelClass}>آدرس URL</label>
              <input name="targetUrl" required type="url" dir="ltr" className={`${inputClass} text-left`} placeholder="https://example.com/webhook" />
            </div>
            <div>
              <label className={labelClass}>کلید مخفی امضا (secret)</label>
              <input name="secret" dir="ltr" className={`${inputClass} text-left`} placeholder="یک رشته تصادفی" />
            </div>
            <div>
              <label className={labelClass}>رویدادها</label>
              <WebhookEventCheckboxes />
            </div>
            <button className="w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-extrabold text-sky-950 hover:bg-sky-400">
              افزودن وب‌هوک
            </button>
          </form>

          <ul className="mt-5 space-y-2">
            {webhooks.map((hook) => (
              <li key={hook.id} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold">{hook.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${hook.isActive ? "bg-emerald-400/15 text-emerald-300" : "bg-red-400/15 text-red-300"}`}>
                    {hook.isActive ? "فعال" : "غیرفعال"}
                  </span>
                  <span className="ms-auto flex gap-1">
                    <form action={toggleWebhookAction.bind(null, hook.id)}>
                      <button aria-label="فعال/غیرفعال" className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-amber-300">
                        <Power className="h-4 w-4" />
                      </button>
                    </form>
                    <form action={deleteWebhookAction.bind(null, hook.id)}>
                      <button aria-label="حذف وب‌هوک" className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </span>
                </div>
                <p dir="ltr" className="mt-1 truncate text-left font-mono text-xs text-zinc-500">{hook.targetUrl}</p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {hook.events.map((event) => (
                    <span key={event} dir="ltr" className="rounded-full bg-sky-400/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      {event}
                    </span>
                  ))}
                </p>
                <div className="mt-2.5">
                  <TestWebhookButton webhookId={hook.id} />
                </div>
              </li>
            ))}
            {webhooks.length === 0 ? <li className="text-sm text-zinc-500">هنوز وب‌هوکی نساختی.</li> : null}
          </ul>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="flex items-center gap-2 text-lg font-black">
          <Bot className="h-5 w-5 text-sky-400" /> فید زنده فعالیت ایجنت‌ها
        </h2>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">هنوز فعالیتی ثبت نشده.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-baseline gap-x-3 text-sm">
                <span className="text-zinc-200">{log.summary}</span>
                <span className="text-xs text-zinc-500">{faDateTime(log.createdAt)}</span>
                <span dir="ltr" className="font-mono text-[11px] text-zinc-600">{log.action}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
