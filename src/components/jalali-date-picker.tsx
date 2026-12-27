"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { addMonths, format, getDate, getDay, getDaysInMonth, getMonth, getYear, newDate } from "date-fns-jalali";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];
const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

function toFa(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

/** ISO میلادی (yyyy-MM-dd) به Date در ظهر UTC تا جابه‌جایی منطقه زمانی رخ ندهد */
function parseIso(iso?: string): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
}

function toIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayUtcNoon(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12));
}

export function JalaliDatePicker({
  name,
  defaultValue = "",
  required = false,
  className = "",
  placeholder = "انتخاب تاریخ",
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => parseIso(value), [value]);
  const today = useMemo(todayUtcNoon, []);
  const [view, setView] = useState<Date>(() => selected ?? today);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const viewYear = getYear(view);
  const viewMonth = getMonth(view);
  const firstOfMonth = newDate(viewYear, viewMonth, 1);
  // شنبه اول هفته: شنبه=۶ در getDay، پس آفست از شنبه
  const blanks = (getDay(firstOfMonth) + 1) % 7;
  const daysInMonth = getDaysInMonth(firstOfMonth);
  const todayIso = toIso(today);

  const pick = (day: number) => {
    setValue(toIso(newDate(viewYear, viewMonth, day)));
    setOpen(false);
  };

  const selectClass =
    "rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-sm font-bold text-zinc-100 outline-none transition focus:border-emerald-400/60";

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-required={required || undefined}
        onClick={() => {
          setView(selected ?? today);
          setOpen((v) => !v);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none transition hover:border-emerald-400/40 focus:border-emerald-400/60 ${selected ? "font-bold text-zinc-100" : "text-zinc-500"} ${className}`}
      >
        <span>{selected ? toFa(format(selected, "d MMMM yyyy")) : placeholder}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-emerald-300" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="تقویم شمسی"
          className="animate-pop absolute start-0 top-full z-50 mt-2 w-[19rem] max-w-[calc(100vw-2rem)] rounded-3xl border border-white/10 bg-zinc-950 p-4 shadow-2xl shadow-black/50"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="ماه قبل"
              onClick={() => setView((v) => addMonths(v, -1))}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <select
                aria-label="ماه"
                className={selectClass}
                value={viewMonth}
                onChange={(e) => setView(newDate(viewYear, Number(e.target.value), 1))}
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>{m}</option>
                ))}
              </select>
              <select
                aria-label="سال"
                className={selectClass}
                value={viewYear}
                onChange={(e) => setView(newDate(Number(e.target.value), viewMonth, 1))}
              >
                {Array.from({ length: 31 }, (_, i) => getYear(today) - 15 + i).map((y) => (
                  <option key={y} value={y}>{toFa(y)}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              aria-label="ماه بعد"
              onClick={() => setView((v) => addMonths(v, 1))}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-zinc-500">
            {WEEKDAYS.map((d, i) => (
              <span key={i} className={i === 6 ? "text-red-300" : undefined}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: blanks }).map((_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = toIso(newDate(viewYear, viewMonth, day));
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              const isFriday = (blanks + day - 1) % 7 === 6;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => pick(day)}
                  aria-pressed={isSelected}
                  className={`aspect-square rounded-xl text-sm transition hover:scale-110 hover:bg-emerald-400/20 ${
                    isSelected
                      ? "bg-emerald-500 font-extrabold text-emerald-950 shadow-lg shadow-emerald-500/30"
                      : isToday
                        ? "font-extrabold text-emerald-300 ring-1 ring-emerald-400/60"
                        : isFriday
                          ? "text-red-300"
                          : "text-zinc-200"
                  }`}
                >
                  {toFa(day)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setValue(todayIso);
                setOpen(false);
              }}
              className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25"
            >
              امروز
            </button>
            <span className="text-[11px] text-zinc-500">
              {toFa(format(today, "EEEE d MMMM"))}
            </span>
            <button
              type="button"
              onClick={() => {
                setValue("");
                setOpen(false);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
            >
              پاک کردن
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
