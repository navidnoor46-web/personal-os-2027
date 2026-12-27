import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, dispatchWebhooks, jsonError, logAgentActivity } from "@/lib/agent";
import { normalizeDigits, parseBankSms } from "@/lib/sms-parser";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  text: z.string().trim().min(1).max(2000),
  sender: z.string().trim().max(60).optional(),
  receivedAt: z.string().datetime().optional(),
});

/**
 * POST /api/v1/agent/sms/ingest (Scope: finance:write)
 * متن خام اول ذخیره می‌شود؛ قانون طلایی: «مانده» موجودی را دقیق همگام می‌کند.
 */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request, "finance:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const parsedBody = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsedBody.success) {
    return jsonError(400, "validation_error", parsedBody.error.issues[0]?.message ?? "ورودی نامعتبر");
  }
  const { text, sender, receivedAt } = parsedBody.data;

  // ۱) هیچ پیامکی گم نمی‌شود: اول خام ذخیره کن
  const log = await prisma.rawSmsLog.create({
    data: {
      rawText: text,
      sender: sender ?? null,
      receivedAt: receivedAt ? new Date(receivedAt) : new Date(),
      status: "PENDING",
      userId: ctx.user.id,
    },
  });

  const parsed = parseBankSms(text, sender);

  // ۲) پیدا کردن حساب: اول ۴ رقم کارت، بعد سرشماره/نام بانک، و اگر فقط یک حساب هست همان
  const accounts = await prisma.bankAccount.findMany({
    where: { userId: ctx.user.id, isActive: true },
  });
  const senderNorm = normalizeDigits(sender ?? "");
  const account =
    (parsed.cardLast4
      ? accounts.find((a) => a.cardLast4 === parsed.cardLast4)
      : undefined) ??
    accounts.find(
      (a) =>
        (a.accountNumber && senderNorm.includes(normalizeDigits(a.accountNumber))) ||
        (parsed.bankName && a.bankName && a.bankName.includes(parsed.bankName)),
    ) ??
    (accounts.length === 1 ? accounts[0] : undefined);

  if (!parsed.ok || !account) {
    const reason = !parsed.ok
      ? parsed.reason
      : "حساب متناظر پیدا نشد؛ از بخش پیامک‌های نیازمند بررسی انتساب بده";
    await prisma.rawSmsLog.update({
      where: { id: log.id },
      data: {
        status: "NEEDS_REVIEW",
        parsedAmount: parsed.amountToman !== null ? String(parsed.amountToman) : null,
        parsedBalance: parsed.balanceToman !== null ? String(parsed.balanceToman) : null,
        parsedType: parsed.type,
        parseNote: reason,
      },
    });
    await logAgentActivity(
      ctx,
      "sms.needs_review",
      `🤖 پیامک بانکی از «${ctx.agentName}» نیازمند بررسی شد: ${reason}`,
      "RawSmsLog",
      log.id,
    );
    return NextResponse.json(
      {
        id: log.id,
        status: "NEEDS_REVIEW",
        reason,
        parsed: {
          bankName: parsed.bankName,
          type: parsed.type,
          amountToman: parsed.amountToman,
          balanceToman: parsed.balanceToman,
          cardLast4: parsed.cardLast4,
        },
      },
      { status: 202 },
    );
  }

  // ۳) اعمال روی حساب با قانون طلایی مانده
  const result = await prisma.$transaction(async (tx) => {
    const transaction =
      parsed.amountToman !== null && parsed.type
        ? await tx.transaction.create({
            data: {
              type: parsed.type,
              amount: String(parsed.amountToman),
              category: "پیامک بانکی",
              description: text.slice(0, 200),
              bankAccountId: account.id,
              userId: ctx.user.id,
            },
          })
        : null;

    const updatedAccount = await tx.bankAccount.update({
      where: { id: account.id },
      data: {
        balance:
          parsed.balanceToman !== null
            ? String(parsed.balanceToman)
            : parsed.type === "INCOME"
              ? { increment: String(parsed.amountToman ?? 0) }
              : { decrement: String(parsed.amountToman ?? 0) },
      },
    });

    await tx.rawSmsLog.update({
      where: { id: log.id },
      data: {
        status: "PARSED",
        bankAccountId: account.id,
        transactionId: transaction?.id ?? null,
        parsedAmount: parsed.amountToman !== null ? String(parsed.amountToman) : null,
        parsedBalance: parsed.balanceToman !== null ? String(parsed.balanceToman) : null,
        parsedType: parsed.type,
        parseNote: parsed.reason,
      },
    });

    return { transaction, balance: updatedAccount.balance.toString() };
  });

  await logAgentActivity(
    ctx,
    "sms.parsed",
    `🤖 پیامک ${parsed.bankName ?? "بانکی"} پردازش شد: ${parsed.type === "INCOME" ? "واریز" : "برداشت"} ${parsed.amountToman?.toLocaleString("fa-IR") ?? "—"} تومان به حساب «${account.name}»`,
    "RawSmsLog",
    log.id,
  );
  await dispatchWebhooks(ctx.user.id, "sms.parsed", {
    smsId: log.id,
    bankName: parsed.bankName,
    type: parsed.type,
    amountToman: parsed.amountToman,
    balanceToman: parsed.balanceToman,
    accountId: account.id,
    accountName: account.name,
    transactionId: result.transaction?.id ?? null,
  });

  return NextResponse.json(
    {
      id: log.id,
      status: "PARSED",
      bankName: parsed.bankName,
      type: parsed.type,
      amountToman: parsed.amountToman,
      balanceToman: parsed.balanceToman,
      accountId: account.id,
      accountName: account.name,
      newBalanceToman: result.balance,
      transactionId: result.transaction?.id ?? null,
    },
    { status: 201 },
  );
}
