'use strict';

function normalizeText(raw) {
  if (!raw) return '';
  const faDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arDigits = '٠١٢٣٤٥٦٧٨٩';
  let s = String(raw);
  for (let i = 0; i < 10; i++) {
    s = s.replaceAll(faDigits[i], String(i)).replaceAll(arDigits[i], String(i));
  }
  return s
    .replace(/\u200c/g, ' ')
    .replace(/[يی]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[ة]/g, 'ه')
    .replace(/[،٬]/g, ',')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function parseNumber(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const BANK_RULES = [
  { key: 'MELLAT', name: 'بانک ملت', senderRe: /mellat|30003333|20003333|9830003333|ملت/i, bodyRe: /بانک ملت|ملت|mellat/i },
  { key: 'BLU', name: 'بلوبانک (سامان)', senderRe: /blu|bluebank|saman|983000901|3000901|بلو/i, bodyRe: /بلوبانک|بلو|آبی|سامان|blu\s?bank/i },
  { key: 'MELLI', name: 'بانک ملی', senderRe: /bmi|melli|700717|700718|ملی/i, bodyRe: /بانک ملی|ملی ایران|ملی/i },
  { key: 'SEPAH', name: 'بانک سپه', senderRe: /sepah|banksepah|سپه/i, bodyRe: /بانک سپه|سپه/i },
  { key: 'PASARGAD', name: 'بانک پاسارگاد', senderRe: /bpi|pasargad|100082|پاسارگاد/i, bodyRe: /پاسارگاد/i },
  { key: 'TEJARAT', name: 'بانک تجارت', senderRe: /tejarat|تجارت/i, bodyRe: /بانک تجارت|تجارت/i },
  { key: 'RESALAT', name: 'بانک رسالت', senderRe: /resalat|rqbank|رسالت/i, bodyRe: /بانک رسالت|رسالت|قرض الحسنه رسالت/i },
  { key: 'KESHAVARZI', name: 'بانک کشاورزی', senderRe: /bki|keshavarzi|کشاورزی/i, bodyRe: /کشاورزی/i },
  { key: 'REFAH', name: 'بانک رفاه', senderRe: /refah|رفاه/i, bodyRe: /بانک رفاه|رفاه کارگران|رفاه/i },
  { key: 'AYANDEH', name: 'بانک آینده', senderRe: /ayandeh|آینده/i, bodyRe: /بانک آینده|آینده/i },
  { key: 'SADERAT', name: 'بانک صادرات', senderRe: /bsi|saderat|صادرات/i, bodyRe: /بانک صادرات|صادرات/i },
  { key: 'MELLAL', name: 'موسسه ملل', senderRe: /melal|ملل/i, bodyRe: /موسسه ملل|ملل/i }
];

function detectBank(normText, normSender) {
  for (const rule of BANK_RULES) {
    if (normSender && rule.senderRe.test(normSender)) return rule;
  }
  for (const rule of BANK_RULES) {
    if (rule.bodyRe.test(normText)) return rule;
  }
  return null;
}

function isIrrelevantSms(normText) {
  // OTP / login codes / promotional messages without balance or transaction keywords
  if (/(رمز پویا|رمز دوم|کد تایید|کد ورود|کد فعال سازی|otp|verification code)/i.test(normText) &&
      !/(واریز|برداشت|مانده|موجودی)/i.test(normText)) {
    return true;
  }
  if (!/(واریز|برداشت|انتقال|خرید|بستانکار|بدهکار|مانده|موجودی|تراکنش|پرداخت|ساتنا|پایا|پل|پوز|شبا|\+\s?[0-9]|-\s?[0-9]|ریال|تومان)/i.test(normText)) {
    return true;
  }
  return false;
}

function detectUnit(normText, snippet) {
  const ctx = (snippet || '') + ' ' + normText;
  // Explicit Toman near the number wins; otherwise Iranian banks default to Rial
  if (snippet && /تومان|تومن|irt/i.test(snippet)) return 'TOMAN';
  if (snippet && /ریال|irr|rls/i.test(snippet)) return 'RIAL';
  if (/تومان|تومن|irt/i.test(ctx) && !/ریال|irr|rls/i.test(ctx)) return 'TOMAN';
  return 'RIAL';
}

function toToman(num, unit) {
  if (num === null || num === undefined) return null;
  if (unit === 'TOMAN') return Math.round(num);
  return Math.round(num / 10);
}

function extractAmountAndType(normText) {
  // Explicit Mellat style: واریز 1,200,000 or برداشت 500,000 or -500,000 / +1,200,000
  const patterns = [
    { type: 'INCOME', re: /(?:واریز|بستانکار|افزایش موجودی|دریافت وجه|سود سپرده|برگشت خرید)[^\n0-9]{0,28}?([0-9][0-9,]*,[0-9,]+|[0-9]{6,})\s*(ریال|تومان|تومن|IRR|IRT)?/i },
    { type: 'EXPENSE', re: /(?:برداشت|بدهکار|خرید از|خرید اینترنتی|پرداخت قبض|پرداخت قسط|کسر از حساب|انتقال وجه به|کارمزد|کارت به کارت به)[^\n0-9]{0,28}?([0-9][0-9,]*,[0-9,]+|[0-9]{6,})\s*(ریال|تومان|تومن|IRR|IRT)?/i },
    // "مبلغ: 500,000 ریال"
    { type: null, re: /مبلغ\s*[:\-]?\s*([0-9][0-9,]{2,})\s*(ریال|تومان|تومن|IRR|IRT)?/i },
    // Signed amount lines (e.g. Mellat: "-150,000" or "+2,000,000")
    { type: 'INCOME', re: /(?:^|\n|\s)\+\s*([0-9][0-9,]{2,})\s*(ریال|تومان|تومن)?/i },
    { type: 'EXPENSE', re: /(?:^|\n|\s)-\s*([0-9][0-9,]{2,})\s*(ریال|تومان|تومن)?/i },
    // BluBank: "150,000 ریال از حسابتون برداشت شد" / "به حسابتون واریز شد"
    { type: null, re: /([0-9][0-9,]{2,})\s*(ریال|تومان|تومن)\s*(?:از|به|بابت)/i }
  ];

  let type = null;
  if (/(واریز|بستانکار|افزایش موجودی|سود سپرده|به حسابتون نشست|به حساب شما نشست|دریافت شد|واریز شد)/i.test(normText)) {
    type = 'INCOME';
  }
  if (/(برداشت|بدهکار|خرید|پرداخت|کسر از حساب|انتقال وجه|کم شد|برداشت شد|کارت به کارت)/i.test(normText)) {
    // If both appear (rare e.g. "واریز وجه ... کارمزد برداشت"), favor first verb
    const incIdx = normText.search(/(واریز|بستانکار|سود سپرده|دریافت شد)/i);
    const expIdx = normText.search(/(برداشت|بدهکار|خرید|پرداخت|کم شد)/i);
    if (incIdx >= 0 && (expIdx < 0 || incIdx < expIdx)) type = 'INCOME';
    else type = 'EXPENSE';
  }

  for (const p of patterns) {
    const m = normText.match(p.re);
    if (m) {
      // Avoid matching card/account numbers accidentally if followed by **** or too long without comma
      const rawNum = m[1];
      if (!rawNum.includes(',') && rawNum.length >= 12) continue;
      const val = parseNumber(rawNum);
      if (!val || val < 100) continue;
      const unit = detectUnit(normText, m[0]);
      const finalType = p.type || type;
      return { amount: toToman(val, unit), rawAmount: val, unit, type: finalType };
    }
  }

  return { amount: null, rawAmount: null, unit: 'RIAL', type };
}

function extractBalance(normText) {
  const reList = [
    /(?:مانده\s*(?:فعلی|حساب|جدید|قابل برداشت|نهایی)?|موجودی\s*(?:فعلی|حساب|جدید|قابل برداشت)?|م\s*:)\s*[:\-]?\s*([0-9][0-9,]{2,})\s*(ریال|تومان|تومن|IRR|IRT)?/i,
    /مانده\s+([0-9][0-9,]{2,})\s*(ریال|تومان|تومن|IRR|IRT)?/i
  ];
  for (const re of reList) {
    const m = normText.match(re);
    if (m) {
      const val = parseNumber(m[1]);
      if (val !== null) {
        const unit = detectUnit(normText, m[0]);
        return { balance: toToman(val, unit), rawBalance: val, balanceUnit: unit };
      }
    }
  }
  return { balance: null, rawBalance: null, balanceUnit: null };
}

function extractLast4(normText) {
  const patterns = [
    /(?:کارت|حساب)\s*[:\-]?\s*\*([0-9]{4})\b/i,
    /(?:کارت|حساب|شماره کارت)\s*(?:به\s*شماره\s*)?[:\-]?\s*(?:\*{2,}|x{2,}|•{2,}|\.{2,}|[0-9]{4,12}[*\-x]+)([0-9]{4})\b/i,
    /(?:\*{2,}|\.{2,}|-{1})([0-9]{4})\b/,
    /حساب\s*[:\-]?\s*[0-9]{2,12}([0-9]{4})\b/i,
    /([0-9]{4})\s*\*{4}\s*[0-9]{4}\s*\*{0,4}/i
  ];
  for (const re of patterns) {
    const m = normText.match(re);
    if (m && m[1] && m[1].length === 4) {
      // Avoid picking a Persian/Gregorian year if it follows date slash
      return m[1];
    }
  }
  return null;
}

function extractMerchantOrNote(normText, bankName, type) {
  const lines = normText.split('\n').map(l => l.trim()).filter(Boolean);
  const labelMatch = normText.match(/(?:بابت|فروشگاه|پذیرنده|شرح|مقصد|به نام)\s*[:\-]\s*([^\n]{2,45})/i);
  if (labelMatch) return labelMatch[1].trim();
  const base = type === 'INCOME' ? 'واریز پیامکی' : (type === 'EXPENSE' ? 'برداشت پیامکی' : 'تراکنش پیامکی');
  return bankName ? `${base} (${bankName})` : (lines[0]?.slice(0, 40) || base);
}

function parseBankSms(text, sender = '') {
  const normText = normalizeText(text);
  const normSender = normalizeText(sender);
  if (!normText || isIrrelevantSms(normText)) {
    return {
      parsed: false,
      status: 'IGNORED',
      reason: 'پیامک بانکی یا تراکنشی تشخیص داده نشد.',
      bankKey: null,
      bankName: null,
      type: null,
      amount: null,
      balance: null,
      unit: null,
      last4: null,
      note: ''
    };
  }

  const bank = detectBank(normText, normSender);
  const { amount, rawAmount, unit, type } = extractAmountAndType(normText);
  const { balance, rawBalance, balanceUnit } = extractBalance(normText);
  const last4 = extractLast4(normText);

  const ok = Boolean(amount && type);
  return {
    parsed: ok,
    status: ok ? 'PARSED' : 'NEEDS_REVIEW',
    reason: ok ? null : 'مبلغ یا نوع تراکنش (واریز/برداشت) به‌طور قطعی تشخیص داده نشد.',
    bankKey: bank ? bank.key : null,
    bankName: bank ? bank.name : null,
    type: type || null,
    amount,
    rawAmount,
    unit,
    balance,
    rawBalance,
    balanceUnit,
    last4,
    note: extractMerchantOrNote(normText, bank ? bank.name : null, type)
  };
}

module.exports = { parseBankSms, normalizeText, BANK_RULES };
