import { createHash, createHmac, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export { AGENT_SCOPES, WEBHOOK_EVENTS } from "@/lib/agent-shared";
import type { WEBHOOK_EVENTS } from "@/lib/agent-shared";

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** کلید خام جدید؛ فقط هش آن در دیتابیس ذخیره می‌شود. */
export function generateAgentKey(): string {
  return `agent_${randomBytes(24).toString("base64url")}`;
}

export type AgentContext = {
  keyId: string;
  agentName: string;
  scopes: string[];
  user: { id: string; name: string; username: string; role: string };
};

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * احراز هویت ایجنت با `Authorization: Bearer <key>` یا `x-api-key`.
 * در صورت خطا، Response آماده برمی‌گرداند.
 */
export async function authenticateAgent(
  request: Request,
  requiredScope: string,
): Promise<{ ctx: AgentContext } | { error: NextResponse }> {
  const auth = request.headers.get("authorization") ?? "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const rawKey = bearer || request.headers.get("x-api-key")?.trim() || "";
  if (!rawKey) {
    return { error: jsonError(401, "missing_api_key", "کلید ایجنت ارسال نشده است") };
  }

  const key = await prisma.agentApiKey.findUnique({
    where: { keyHash: sha256(rawKey) },
    include: { user: { select: { id: true, name: true, username: true, role: true } } },
  });
  if (!key || !key.isActive) {
    return { error: jsonError(401, "invalid_api_key", "کلید ایجنت معتبر یا فعال نیست") };
  }
  if (key.expiresAt && key.expiresAt < new Date()) {
    return { error: jsonError(401, "expired_api_key", "کلید ایجنت منقضی شده است") };
  }
  const allowed =
    key.scopes.includes(requiredScope) ||
    (requiredScope === "read:all" && key.scopes.length > 0);
  if (!allowed) {
    return {
      error: jsonError(403, "insufficient_scope", `این کلید دسترسی ${requiredScope} ندارد`),
    };
  }

  await prisma.agentApiKey.update({
    where: { id: key.id },
    data: { lastUsedAt: new Date() },
  });

  return {
    ctx: { keyId: key.id, agentName: key.name, scopes: key.scopes, user: key.user },
  };
}

export async function logAgentActivity(
  ctx: AgentContext,
  action: string,
  summary: string,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await prisma.agentActivityLog.create({
    data: {
      agentName: ctx.agentName,
      action,
      summary,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
      metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : undefined,
      userId: ctx.user.id,
    },
  });
}

/** ارسال وب‌هوک با امضای HMAC-SHA256 در هدر x-webhook-signature */
export async function sendWebhook(
  targetUrl: string,
  secret: string | null,
  event: string,
  data: Record<string, unknown>,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const body = JSON.stringify({ event, createdAt: new Date().toISOString(), data });
  const signature = createHmac("sha256", secret ?? "").update(body).digest("hex");
  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-event": event,
        "x-webhook-signature": `sha256=${signature}`,
      },
      body,
      signal: AbortSignal.timeout(5000),
    });
    return { ok: response.ok, status: response.status };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }
}

/** ارسال رویداد به همه وب‌هوک‌های فعال کاربر که این رویداد را انتخاب کرده‌اند. */
export async function dispatchWebhooks(
  userId: string,
  event: (typeof WEBHOOK_EVENTS)[number],
  data: Record<string, unknown>,
): Promise<void> {
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: { userId, isActive: true, events: { has: event } },
  });
  await Promise.allSettled(
    subscriptions.map((sub) => sendWebhook(sub.targetUrl, sub.secret, event, data)),
  );
}
