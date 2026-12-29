'use strict';

const assert = require('node:assert/strict');
const { parseBankSms } = require('./lib/sms-parser');

const CASES = [
  {
    name: 'Mellat deposit (Rial -> Toman + Balance Sync)',
    sender: '30003333',
    text: 'بانک ملت\nواریز 25,000,000\nحساب *1234\nمانده 148,500,000\n1405/10/08',
    expect: { parsed: true, bankKey: 'MELLAT', type: 'INCOME', amount: 2500000, balance: 14850000, last4: '1234' }
  },
  {
    name: 'BluBank withdrawal in Persian digits & Toman',
    sender: 'BlueBank',
    text: 'بلوبانک\nمبلغ ۳۵۰,۰۰۰ تومان از حسابتون برداشت شد.\nموجودی: ۴,۱۲۰,۰۰۰ تومان\nبابت: سوپرمارکت آنلاین',
    expect: { parsed: true, bankKey: 'BLU', type: 'EXPENSE', amount: 350000, balance: 4120000 }
  },
  {
    name: 'Melli purchase (Rial default)',
    sender: '700717',
    text: 'بانک ملی ایران\nبرداشت: 1,200,000 ریال\nکارت: ****5678\nمانده: 32,000,000 ریال',
    expect: { parsed: true, bankKey: 'MELLI', type: 'EXPENSE', amount: 120000, balance: 3200000, last4: '5678' }
  },
  {
    name: 'Sepah deposit',
    sender: 'BankSepah',
    text: 'بانک سپه\nواریز به حساب 4412 مبلغ 50,000,000 ریال\nمانده: 95,000,000 ریال',
    expect: { parsed: true, bankKey: 'SEPAH', type: 'INCOME', amount: 5000000, balance: 9500000 }
  },
  {
    name: 'Pasargad expense with Arabic digits',
    sender: 'BPI',
    text: 'بانک پاسارگاد\nخرید از فروشگاه: ۲,۵۰۰,۰۰۰ ریال\nکارت ****9087\nمانده: ۱۲,۵۰۰,۰۰۰ ریال',
    expect: { parsed: true, bankKey: 'PASARGAD', type: 'EXPENSE', amount: 250000, balance: 1250000, last4: '9087' }
  },
  {
    name: 'Tejarat signed withdrawal',
    sender: 'Tejarat',
    text: 'بانک تجارت\n-800,000\nمانده: 4,200,000 ریال\nحساب *7766',
    expect: { parsed: true, bankKey: 'TEJARAT', type: 'EXPENSE', amount: 80000, balance: 420000, last4: '7766' }
  },
  {
    name: 'Resalat deposit without balance',
    sender: 'RQBank',
    text: 'بانک قرض الحسنه رسالت\nواریز مبلغ 10,000,000 ریال بابت تسویه فاکتور',
    expect: { parsed: true, bankKey: 'RESALAT', type: 'INCOME', amount: 1000000, balance: null }
  },
  {
    name: 'Keshavarzi withdrawal',
    sender: 'BKI',
    text: 'بانک کشاورزی\nبرداشت 4,500,000 ریال\nمانده 19,800,000 ریال',
    expect: { parsed: true, bankKey: 'KESHAVARZI', type: 'EXPENSE', amount: 450000, balance: 1980000 }
  },
  {
    name: 'Refah deposit',
    sender: 'Refah',
    text: 'بانک رفاه کارگران\nبستانکار: 6,000,000 ریال\nمانده قابل برداشت: 22,000,000 ریال',
    expect: { parsed: true, bankKey: 'REFAH', type: 'INCOME', amount: 600000, balance: 2200000 }
  },
  {
    name: 'Ayandeh withdrawal',
    sender: 'Ayandeh',
    text: 'بانک آینده\nپرداخت قسط مبلغ 15,000,000 ریال\nمانده: 40,000,000 ریال',
    expect: { parsed: true, bankKey: 'AYANDEH', type: 'EXPENSE', amount: 1500000, balance: 4000000 }
  },
  {
    name: 'Irrelevant promotional SMS should be IGNORED',
    sender: '50001000',
    text: 'تخفیف ویژه زمستانی تا ۵۰ درصد روی تمامی محصولات!',
    expect: { parsed: false, status: 'IGNORED' }
  },
  {
    name: 'OTP message should be IGNORED',
    sender: 'BlueBank',
    text: 'بلوبانک: رمز پویا شما 482910 می باشد. مدت اعتبار ۱۲۰ ثانیه.',
    expect: { parsed: false, status: 'IGNORED' }
  }
];

let passed = 0;
for (const c of CASES) {
  const res = parseBankSms(c.text, c.sender);
  for (const [k, v] of Object.entries(c.expect)) {
    assert.equal(res[k], v, `[${c.name}] expected ${k}=${v}, got ${res[k]} (${JSON.stringify(res)})`);
  }
  passed += 1;
  console.log(`PASS (${passed}/${CASES.length}): ${c.name}`);
}
console.log(`\nAll ${passed} SMS parser tests passed!`);
