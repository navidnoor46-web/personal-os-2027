'use strict';

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178
];

const J_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

const G_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

const FA_WEEKDAYS = [
  'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'
];

function idiv(a, b) {
  return Math.trunc(a / b);
}

function imod(a, b) {
  return a - idiv(a, b) * b;
}

function jalCal(jy) {
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  for (let i = 1; i < BREAKS.length; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + idiv(jump, 33) * 8 + idiv(imod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + idiv(n, 33) * 8 + idiv(imod(n, 33) + 3, 4);
  if (imod(jump, 33) === 4 && (jump - n) === 4) leapJ += 1;
  const leapG = idiv(gy, 4) - idiv((idiv(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if ((jump - n) < 6) n = n - jump + idiv(jump + 4, 33) * 33;
  let leap = imod(imod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = idiv((gy + idiv(gm - 8, 6) + 100100) * 1461, 4)
    + idiv(153 * imod(gm + 9, 12) + 2, 5)
    + gd - 34840408;
  d = d - idiv(idiv(gy + 100100 + idiv(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + idiv(idiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = idiv(imod(j, 1461), 4) * 5 + 308;
  const gd = idiv(imod(i, 153), 5) + 1;
  const gm = imod(idiv(i, 153), 12) + 1;
  const gy = idiv(j, 1461) - 100100 + idiv(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - idiv(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + idiv(k, 31), jd: imod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + idiv(k, 30), jd: imod(k, 30) + 1 };
}

function toJalali(gy, gm, gd) {
  return d2j(g2d(gy, gm, gd));
}

function toGregorian(jy, jm, jd) {
  return d2g(j2d(jy, jm, jd));
}

function isLeapJalali(jy) {
  return jalCal(jy).leap === 0;
}

function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalali(jy) ? 30 : 29;
}

function toFaDigits(input) {
  const map = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
  return String(input ?? '').replace(/\d/g, (d) => map[Number(d)]);
}

function formatIsoDateInTehran(date = new Date()) {
  // Tehran is UTC+03:30 year-round (DST abolished in Iran)
  const ms = date.getTime() + 3.5 * 60 * 60 * 1000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatJalaliFull(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const j = toJalali(y, m, d);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    ...j,
    weekday: FA_WEEKDAYS[wd],
    monthName: J_MONTHS[j.jm - 1],
    label: `${FA_WEEKDAYS[wd]}، ${toFaDigits(j.jd)} ${J_MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}`,
    short: `${toFaDigits(j.jy)}/${toFaDigits(String(j.jm).padStart(2,'0'))}/${toFaDigits(String(j.jd).padStart(2,'0'))}`,
    gregLabel: `${d} ${G_MONTHS[m - 1]} ${y}`
  };
}

module.exports = {
  J_MONTHS, G_MONTHS, FA_WEEKDAYS,
  toJalali, toGregorian, isLeapJalali, jalaliMonthLength,
  toFaDigits, formatIsoDateInTehran, formatJalaliFull
};
