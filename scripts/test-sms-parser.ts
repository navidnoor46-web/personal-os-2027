import assert from "node:assert/strict";
import { parseBankSms } from "../src/lib/sms-parser";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`✅ ${name}`);
}

// ۱) ملت — برداشت ریالی با مانده
check("ملت: برداشت ریال + مانده", () => {
  const r = parseBankSms(
    "بانک ملت\nبرداشت از حساب 123456 مبلغ 500,000 ریال\nمانده: 2,000,000 ریال",
    "BankMellat",
  );
  assert.equal(r.ok, true);
  assert.equal(r.bankName, "ملت");
  assert.equal(r.type, "EXPENSE");
  assert.equal(r.amountToman, 50_000);
  assert.equal(r.balanceToman, 200_000);
});

// ۲) بلوبانک — خرید تومانی با اعداد فارسی
check("بلوبانک: خرید تومان با اعداد فارسی", () => {
  const r = parseBankSms("بلوبانک\nخرید اینترنتی ۲۵۰٬۰۰۰ تومان\nمانده: ۱٬۰۰۰٬۰۰۰ تومان");
  assert.equal(r.ok, true);
  assert.equal(r.bankName, "سامان");
  assert.equal(r.type, "EXPENSE");
  assert.equal(r.amountToman, 250_000);
  assert.equal(r.balanceToman, 1_000_000);
});

// ۳) ملی — واریز ریالی
check("ملی: واریز ریال", () => {
  const r = parseBankSms(
    "بانک ملی ایران\nواریز به حساب شما مبلغ: 10,000,000 ریال\nمانده: 15,500,000 ریال",
  );
  assert.equal(r.ok, true);
  assert.equal(r.bankName, "ملی");
  assert.equal(r.type, "INCOME");
  assert.equal(r.amountToman, 1_000_000);
  assert.equal(r.balanceToman, 1_550_000);
});

// ۴) سپه — پرداخت بدون مانده
check("سپه: پرداخت بدون مانده", () => {
  const r = parseBankSms("بانک سپه\nپرداخت قبض مبلغ 1,200,000 ریال از کارت ****4321");
  assert.equal(r.ok, true);
  assert.equal(r.type, "EXPENSE");
  assert.equal(r.amountToman, 120_000);
  assert.equal(r.balanceToman, null);
  assert.equal(r.cardLast4, "4321");
});

// ۵) پاسارگاد — بستانکار
check("پاسارگاد: بستانکار", () => {
  const r = parseBankSms("پاسارگاد\nحساب شما بستانکار شد: 3,000,000 ریال\nمانده 8,000,000 ریال");
  assert.equal(r.ok, true);
  assert.equal(r.type, "INCOME");
  assert.equal(r.amountToman, 300_000);
  assert.equal(r.balanceToman, 800_000);
});

// ۶) تجارت — بدهکار با اعداد عربی
check("تجارت: بدهکار با اعداد عربی", () => {
  const r = parseBankSms("بانک تجارت\nحساب شما بدهکار شد مبلغ ٤٥٠٬٠٠٠ ریال مانده ٩٠٠٬٠٠٠ ریال");
  assert.equal(r.ok, true);
  assert.equal(r.type, "EXPENSE");
  assert.equal(r.amountToman, 45_000);
  assert.equal(r.balanceToman, 90_000);
});

// ۷) رسالت — حقوق تومانی
check("رسالت: واریز حقوق تومان", () => {
  const r = parseBankSms("بانک رسالت\nواریز حقوق 25,000,000 تومان\nمانده: 30,000,000 تومان");
  assert.equal(r.ok, true);
  assert.equal(r.type, "INCOME");
  assert.equal(r.amountToman, 25_000_000);
  assert.equal(r.balanceToman, 30_000_000);
});

// ۸) کشاورزی — فقط مانده (استعلام موجودی)
check("کشاورزی: فقط مانده", () => {
  const r = parseBankSms("بانک کشاورزی\nمانده حساب شما: 4,500,000 ریال");
  assert.equal(r.ok, true);
  assert.equal(r.amountToman, null);
  assert.equal(r.balanceToman, 450_000);
});

// ۹) پیامک نامربوط — نیازمند بررسی
check("پیامک نامربوط: نیازمند بررسی", () => {
  const r = parseBankSms("کد تایید شما 123456 است. آن را در اختیار کسی قرار ندهید.");
  assert.equal(r.ok, false);
});

// ۱۰) رفاه — خرید با کارت و مانده، بدون اشتباه گرفتن شماره کارت با مبلغ
check("رفاه: شماره کارت مبلغ نیست", () => {
  const r = parseBankSms(
    "بانک رفاه\nخرید با کارت 589463******9876 مبلغ 750,000 ریال\nمانده: 1,250,000 ریال",
  );
  assert.equal(r.ok, true);
  assert.equal(r.amountToman, 75_000);
  assert.equal(r.balanceToman, 125_000);
});

console.log(`\n🎉 همه ${passed} تست پارسر پیامک پاس شد`);
