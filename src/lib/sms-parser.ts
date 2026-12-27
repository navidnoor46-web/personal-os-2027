/**
 * پارسر پیامک بانکی ایران.
 * - اعداد فارسی/عربی استاندارد می‌شوند.
 * - ریال به تومان تبدیل می‌شود (تقسیم بر ۱۰)؛ تومان دست‌نخورده می‌ماند.
 * - «مانده» جدا تشخیص داده می‌شود تا قانون طلایی همگام‌سازی موجودی اعمال شود.
 */

export type ParsedSms = {
  ok: boolean;
  bankName: string | null;
  type: "INCOME" | "EXPENSE" | null;
  /** مبلغ تراکنش به تومان */
  amountToman: number | null;
  /** مانده حساب به تومان، اگر در پیامک بود */
  balanceToman: number | null;
  cardLast4: string | null;
  reason: string;
};

const BANKS: { name: string; keywords: string[] }[] = [
  { name: "ملت", keywords: ["ملت", "mellat"] },
  { name: "سامان", keywords: ["سامان", "بلوبانک", "بلو بانک", "blubank", "saman"] },
  { name: "ملی", keywords: ["ملی ایران", "بانک ملی", "bmi"] },
  { name: "سپه", keywords: ["سپه", "sepah"] },
  { name: "پاسارگاد", keywords: ["پاسارگاد", "pasargad"] },
  { name: "تجارت", keywords: ["تجارت", "tejarat"] },
  { name: "رفاه", keywords: ["رفاه کارگران", "رفاه", "refah"] },
  { name: "رسالت", keywords: ["رسالت", "resalat"] },
  { name: "کشاورزی", keywords: ["کشاورزی", "keshavarzi"] },
  { name: "صادرات", keywords: ["صادرات", "saderat"] },
  { name: "مسکن", keywords: ["مسکن", "maskan"] },
  { name: "پارسیان", keywords: ["پارسیان", "parsian"] },
  { name: "آینده", keywords: ["آینده", "ayandeh"] },
  { name: "شهر", keywords: ["بانک شهر"] },
  { name: "اقتصاد نوین", keywords: ["اقتصاد نوین", "اقتصادنوین"] },
  { name: "سینا", keywords: ["سینا"] },
  { name: "گردشگری", keywords: ["گردشگری"] },
  { name: "ایران زمین", keywords: ["ایران زمین", "ایران‌زمین"] },
  { name: "خاورمیانه", keywords: ["خاورمیانه"] },
  { name: "کارآفرین", keywords: ["کارآفرین"] },
  { name: "پست بانک", keywords: ["پست بانک", "پست‌بانک"] },
  { name: "توسعه تعاون", keywords: ["توسعه تعاون"] },
  { name: "صنعت و معدن", keywords: ["صنعت و معدن"] },
  { name: "دی", keywords: ["بانک دی"] },
];

const INCOME_WORDS = ["واریز", "بستانکار", "دریافت", "افزایش موجودی", "حقوق", "سود سپرده"];
const EXPENSE_WORDS = [
  "برداشت",
  "خرید",
  "پرداخت",
  "بدهکار",
  "کسر",
  "انتقال از",
  "کارمزد",
  "قبض",
  "قسط",
];

export function normalizeDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".")
    .replace(/‌/g, " ");
}

function detectBank(text: string, sender?: string | null): string | null {
  const haystack = `${sender ?? ""} ${text}`.toLowerCase();
  for (const bank of BANKS) {
    if (bank.keywords.some((k) => haystack.includes(k.toLowerCase()))) return bank.name;
  }
  return null;
}

/** تبدیل مبلغ با واحد نزدیکش به تومان */
function toToman(value: number, contextAfter: string, wholeText: string): number {
  const near = contextAfter.slice(0, 24);
  if (near.includes("تومان")) return value;
  if (near.includes("ریال")) return value / 10;
  // واحد نزدیک نبود؛ از واحد کلی پیامک استفاده کن، پیش‌فرض ریال است.
  if (!wholeText.includes("ریال") && wholeText.includes("تومان")) return value;
  return value / 10;
}

type MoneyHit = { value: number; index: number; end: number; raw: string };

function moneyHits(text: string): MoneyHit[] {
  const hits: MoneyHit[] = [];
  const regex = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{4,}(?:\.\d+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const digits = raw.replace(/[,.]/g, "");
    // شماره کارت/حساب/پیگیری طولانی را مبلغ حساب نکن
    if (digits.length >= 13) continue;
    const before = text.slice(Math.max(0, match.index - 28), match.index);
    // تکه‌ای از شماره کارت ماسک‌شده مثل 589463******9876 مبلغ نیست
    if (before.endsWith("*") || text[match.index + raw.length] === "*") continue;
    // عددی که بلافاصله بعد از «حساب/کارت/شماره/پیگیری» آمده شماره است، نه مبلغ
    // (مثل «برداشت از حساب 123456 مبلغ ...»)؛ ولی «مبلغ 500,000» برچسب مبلغ دارد.
    if (
      /(کارت|حساب|شماره|پیگیری|مرجع|تاریخ|ساعت|کد)\s*[:\-]?\s*$/.test(before) &&
      !/مبلغ\s*[:\-]?\s*$/.test(before)
    ) {
      continue;
    }
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0) continue;
    hits.push({ value, index: match.index, end: match.index + raw.length, raw });
  }
  return hits;
}

export function parseBankSms(rawText: string, sender?: string | null): ParsedSms {
  const text = normalizeDigits(rawText ?? "");
  const bankName = detectBank(text, sender);

  const cardMatch =
    text.match(/(?:کارت|card)[^\d]{0,12}(?:\d{4}[\s\-*xX]{0,8}){0,3}(\d{4})\b/i) ??
    text.match(/\*{2,}(\d{4})\b/) ??
    text.match(/\b\d{4}[\s\-]\d{2}\*{2}[\s\-]\*{4}[\s\-](\d{4})\b/);
  const cardLast4 = cardMatch?.[1] ?? null;

  const hits = moneyHits(text);

  // مانده: اولین مبلغ بعد از کلمه «مانده»
  let balanceToman: number | null = null;
  let balanceHit: MoneyHit | null = null;
  const balanceIndex = text.indexOf("مانده");
  if (balanceIndex >= 0) {
    balanceHit = hits.find((h) => h.index > balanceIndex) ?? null;
    if (balanceHit) {
      balanceToman = toToman(balanceHit.value, text.slice(balanceHit.end), text);
    }
  }

  // نوع تراکنش
  let type: ParsedSms["type"] = null;
  const firstIncome = Math.min(
    ...INCOME_WORDS.map((w) => {
      const i = text.indexOf(w);
      return i < 0 ? Infinity : i;
    }),
  );
  const firstExpense = Math.min(
    ...EXPENSE_WORDS.map((w) => {
      const i = text.indexOf(w);
      return i < 0 ? Infinity : i;
    }),
  );
  if (firstIncome < firstExpense) type = "INCOME";
  else if (firstExpense < Infinity) type = "EXPENSE";

  // مبلغ تراکنش: ترجیح با مبلغِ برچسب‌دار (مبلغ/برداشت/واریز/خرید/پرداخت)، وگرنه اولین مبلغ غیر از مانده
  const candidates = hits.filter((h) => h !== balanceHit);
  let amountHit: MoneyHit | null = null;
  for (const hit of candidates) {
    const before = text.slice(Math.max(0, hit.index - 40), hit.index);
    if (/(مبلغ|برداشت|واریز|خرید|پرداخت|بستانکار|بدهکار)/.test(before)) {
      amountHit = hit;
      break;
    }
  }
  amountHit = amountHit ?? candidates[0] ?? null;
  const amountToman = amountHit
    ? toToman(amountHit.value, text.slice(amountHit.end), text)
    : null;

  if (amountToman === null && balanceToman === null) {
    return {
      ok: false,
      bankName,
      type,
      amountToman,
      balanceToman,
      cardLast4,
      reason: "مبلغ یا مانده‌ای در پیامک پیدا نشد",
    };
  }
  if (amountToman !== null && type === null) {
    return {
      ok: false,
      bankName,
      type,
      amountToman,
      balanceToman,
      cardLast4,
      reason: "نوع تراکنش (واریز/برداشت) مشخص نشد",
    };
  }

  return {
    ok: true,
    bankName,
    type,
    amountToman,
    balanceToman,
    cardLast4,
    reason: balanceToman !== null ? "با مانده همگام می‌شود" : "بدون مانده؛ مبلغ اعمال می‌شود",
  };
}
