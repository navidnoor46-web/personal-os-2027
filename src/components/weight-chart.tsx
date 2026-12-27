"use client";

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type WeightPoint = { date: string; label: string; weight: number };

export function WeightChart({ data, current }: { data: WeightPoint[]; current: number | null }) {
  const [target, setTarget] = useState<number | null>(null);
  const [targetInput, setTargetInput] = useState("");

  useEffect(() => {
    const saved = Number(localStorage.getItem("personal-os-weight-target") ?? "");
    if (saved > 0) {
      setTarget(saved);
      setTargetInput(String(saved));
    }
  }, []);

  const start = data[0]?.weight ?? current;
  const progress =
    target && start && current && start !== target
      ? Math.max(0, Math.min(100, Math.round(((start - current) / (start - target)) * 100)))
      : null;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-400">وزن هدف (کیلو)</label>
          <input
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            inputMode="decimal"
            dir="ltr"
            className="w-32 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-left text-sm outline-none focus:border-emerald-400/60"
            placeholder="75"
          />
        </div>
        <button
          onClick={() => {
            const value = Number(targetInput);
            if (value > 0) {
              setTarget(value);
              localStorage.setItem("personal-os-weight-target", String(value));
            }
          }}
          className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400"
        >
          ثبت هدف
        </button>
        {target && current ? (
          <p className="text-sm text-zinc-300">
            از <b>{start?.toLocaleString("fa-IR")}</b> تا هدف <b>{target.toLocaleString("fa-IR")}</b> کیلو؛
            الان <b className="text-emerald-300">{current.toLocaleString("fa-IR")}</b> کیلو
            {Math.abs(current - target) > 0.05
              ? ` (${Math.abs(current - target).toLocaleString("fa-IR")} کیلو مونده)`
              : " — به هدف رسیدی 🎉"}
          </p>
        ) : null}
      </div>

      {progress !== null ? (
        <div className="mt-4">
          <div className="flex justify-between text-xs font-bold text-zinc-400">
            <span>پیشرفت تا وزن هدف</span>
            <span className="text-emerald-300">{progress.toLocaleString("fa-IR")}٪</span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-700"
              style={{ width: `${progress}%`, boxShadow: "0 0 18px #22c55e" }}
            />
          </div>
        </div>
      ) : null}

      {data.length > 1 ? (
        <div dir="ltr" className="mt-5 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid stroke="rgba(255,255,255,.08)" />
              <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
              <YAxis domain={["dataMin - 1", "dataMax + 1"]} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,.15)", borderRadius: 12 }}
                formatter={(value) => [`${Number(value).toLocaleString("fa-IR")} کیلو`, "وزن"]}
              />
              {target ? <ReferenceLine y={target} stroke="#f59e0b" strokeDasharray="6 4" label="هدف" /> : null}
              <Line type="monotone" dataKey="weight" stroke="#22c55e" strokeWidth={3} dot={{ r: 3, fill: "#22c55e" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-5 text-sm text-zinc-500">برای دیدن نمودار روند، حداقل دو بار وزنت رو ثبت کن 📈</p>
      )}
    </div>
  );
}
