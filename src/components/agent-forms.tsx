"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Send } from "lucide-react";
import {
  createAgentKeyAction,
  testWebhookAction,
  type CreateKeyState,
  type TestWebhookState,
} from "@/app/actions";
import { AGENT_SCOPES, WEBHOOK_EVENTS } from "@/lib/agent-shared";
import { inputClass, labelClass } from "@/components/ui";

const SCOPE_LABEL: Record<string, string> = {
  "read:all": "خواندن همه‌چیز",
  "projects:write": "ساخت/ویرایش پروژه و قدم",
  "tasks:write": "ساخت/ویرایش کار",
  "finance:write": "ثبت مالی و پیامک (فاز ۴)",
  "fitness:write": "ثبت فیتنس (فاز ۴)",
};

export function CreateKeyForm() {
  const [state, formAction, pending] = useActionState<CreateKeyState, FormData>(
    createAgentKeyAction,
    {},
  );
  const [copied, setCopied] = useState(false);

  return (
    <div>
      <form action={formAction} className="space-y-3">
        <div>
          <label className={labelClass}>نام ایجنت</label>
          <input name="name" required className={inputClass} placeholder="مثلاً Telegram-Bot یا n8n یا Muse" />
        </div>
        <div>
          <label className={labelClass}>دسترسی‌ها (Scope)</label>
          <div className="space-y-1.5">
            {AGENT_SCOPES.map((scope) => (
              <label key={scope} className="flex cursor-pointer items-center gap-2 rounded-xl bg-black/20 px-3 py-2 text-sm">
                <input type="checkbox" name="scopes" value={scope} className="h-4 w-4 accent-emerald-500" />
                <span dir="ltr" className="font-mono text-xs text-sky-300">{scope}</span>
                <span className="text-zinc-400">{SCOPE_LABEL[scope]}</span>
              </label>
            ))}
          </div>
        </div>
        <button
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" /> ساخت کلید
        </button>
      </form>

      {state.error ? (
        <p className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-300">
          {state.error}
        </p>
      ) : null}

      {state.rawKey ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4">
          <p className="text-sm font-black text-emerald-200">
            کلید «{state.name}» ساخته شد 🎉 همین حالا کپی‌اش کن؛ فقط یک‌بار نمایش داده می‌شه و در دیتابیس فقط هشش ذخیره شده.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code dir="ltr" className="min-w-0 flex-1 truncate rounded-xl bg-black/40 px-3 py-2.5 text-left font-mono text-xs text-emerald-200">
              {state.rawKey}
            </code>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(state.rawKey ?? "");
                setCopied(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-extrabold text-emerald-950 hover:bg-emerald-400"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "کپی شد" : "کپی"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function WebhookEventCheckboxes() {
  return (
    <div className="space-y-1.5">
      {WEBHOOK_EVENTS.map((event) => (
        <label key={event} className="flex cursor-pointer items-center gap-2 rounded-xl bg-black/20 px-3 py-2 text-sm">
          <input type="checkbox" name="events" value={event} className="h-4 w-4 accent-emerald-500" />
          <span dir="ltr" className="font-mono text-xs text-sky-300">{event}</span>
        </label>
      ))}
    </div>
  );
}

export function TestWebhookButton({ webhookId }: { webhookId: string }) {
  const [state, formAction, pending] = useActionState<TestWebhookState, FormData>(
    testWebhookAction,
    {},
  );
  return (
    <div>
      <form action={formAction}>
        <input type="hidden" name="webhookId" value={webhookId} />
        <button
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-extrabold text-sky-950 hover:bg-sky-400 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" /> ارسال تست
        </button>
      </form>
      {state.message ? <p className="mt-1.5 text-xs font-semibold text-zinc-300">{state.message}</p> : null}
    </div>
  );
}
