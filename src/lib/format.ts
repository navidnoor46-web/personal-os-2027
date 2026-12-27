import { format } from "date-fns-jalali";

/** عدد با جداکننده هزارگان فارسی */
export function formatNumber(value: number | string): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 }).format(num);
}

export function formatToman(value: number | string): string {
  return `${formatNumber(value)} تومان`;
}

/** تاریخ شمسی اصلی + میلادی فرعی */
export function dualDate(date: Date = new Date()): { jalali: string; gregorian: string } {
  return {
    jalali: format(date, "EEEE d MMMM yyyy"),
    gregorian: new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date),
  };
}
