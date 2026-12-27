"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { createProjectAction } from "@/app/actions";
import { PROJECT_COLORS, PROJECT_ICONS } from "@/lib/projects";
import { inputClass, labelClass } from "@/components/ui";
import { JalaliDatePicker } from "@/components/jalali-date-picker";

export function NewProjectButton() {
  const [open, setOpen] = useState(false);
  const [icon, setIcon] = useState("🚀");
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const dialogRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 shadow-[0_0_24px_rgba(34,197,94,.45)] transition hover:bg-emerald-400"
      >
        <Plus className="h-4 w-4" /> پروژه جدید
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div ref={dialogRef} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">پروژه جدید 🚀</h2>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10" aria-label="بستن">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={createProjectAction} className="mt-4 space-y-4">
              <input type="hidden" name="icon" value={icon} />
              <input type="hidden" name="color" value={color} />
              <div>
                <label className={labelClass}>عنوان پروژه *</label>
                <input name="title" required minLength={2} className={inputClass} placeholder="مثلاً راه‌اندازی فروشگاه دوم" />
              </div>
              <div>
                <label className={labelClass}>توضیح کوتاه</label>
                <textarea name="description" rows={2} className={inputClass} placeholder="این پروژه قراره به کجا برسه؟" />
              </div>
              <div>
                <label className={labelClass}>آیکن</label>
                <div className="flex flex-wrap gap-1.5">
                  {PROJECT_ICONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setIcon(item)}
                      className={`rounded-xl px-2.5 py-1.5 text-xl transition ${icon === item ? "bg-emerald-400/20 ring-1 ring-emerald-400" : "bg-white/5 hover:bg-white/10"}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>رنگ</label>
                <div className="flex gap-2">
                  {PROJECT_COLORS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setColor(item)}
                      aria-label={item}
                      className={`h-8 w-8 rounded-full transition ${color === item ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950" : ""}`}
                      style={{ background: item, boxShadow: `0 0 12px ${item}` }}
                    />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>دسته‌بندی</label>
                  <input name="category" className={inputClass} placeholder="کسب‌وکار، مطالعه…" />
                </div>
                <div>
                  <label className={labelClass}>دسترسی</label>
                  <select name="visibility" className={inputClass} defaultValue="SHARED">
                    <option value="SHARED">مشترک (هر دو می‌بینیم)</option>
                    <option value="PRIVATE">خصوصی (فقط خودم)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>تاریخ هدف</label>
                  <JalaliDatePicker name="targetDate" />
                </div>
                <div>
                  <label className={labelClass}>هدف بودجه (تومان)</label>
                  <input name="budgetGoal" inputMode="numeric" className={inputClass} placeholder="مثلاً 50000000" />
                </div>
              </div>
              <div>
                <label className={labelClass}>اولین قدم (قدم بعدی)</label>
                <input name="firstStep" className={inputClass} placeholder="کوچک‌ترین قدم بعدی چیه؟" />
              </div>
              <button className="w-full rounded-2xl bg-emerald-500 py-3 font-extrabold text-emerald-950 transition hover:bg-emerald-400">
                بساز و شروع کن 🎯
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
