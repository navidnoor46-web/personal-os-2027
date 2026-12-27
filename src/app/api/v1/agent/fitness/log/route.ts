import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateAgent, jsonError, logAgentActivity } from "@/lib/agent";
import { habitDate } from "@/lib/finance";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    weightKg: z.number().positive().max(500).optional(),
    date: z.string().datetime().optional(),
    workoutDone: z.boolean().optional(),
    dietStatus: z.enum(["GREEN", "YELLOW", "RED"]).optional(),
    waterCups: z.number().int().min(0).max(50).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) =>
      d.weightKg !== undefined ||
      d.workoutDone !== undefined ||
      d.dietStatus !== undefined ||
      d.waterCups !== undefined,
    { message: "حداقل وزن یا یکی از عادت‌های روزانه را بفرست" },
  );

/** POST /api/v1/agent/fitness/log (Scope: fitness:write) */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request, "fitness:write");
  if ("error" in auth) return auth.error;
  const { ctx } = auth;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError(400, "validation_error", parsed.error.issues[0]?.message ?? "ورودی نامعتبر");
  }
  const data = parsed.data;
  const when = data.date ? new Date(data.date) : new Date();
  const summaryParts: string[] = [];

  let weightLogId: string | null = null;
  if (data.weightKg !== undefined) {
    const log = await prisma.weightLog.create({
      data: {
        weightKg: String(data.weightKg),
        date: when,
        notes: data.notes ?? null,
        userId: ctx.user.id,
      },
    });
    weightLogId = log.id;
    summaryParts.push(`وزن ${data.weightKg.toLocaleString("fa-IR")} کیلو`);
  }

  let habit = null;
  if (
    data.workoutDone !== undefined ||
    data.dietStatus !== undefined ||
    data.waterCups !== undefined
  ) {
    const date = habitDate(when);
    habit = await prisma.dailyHabit.upsert({
      where: { userId_date: { userId: ctx.user.id, date } },
      update: {
        workoutDone: data.workoutDone,
        dietStatus: data.dietStatus,
        waterCups: data.waterCups,
        notes: data.notes,
      },
      create: {
        date,
        workoutDone: data.workoutDone ?? false,
        dietStatus: data.dietStatus,
        waterCups: data.waterCups ?? 0,
        notes: data.notes,
        userId: ctx.user.id,
      },
    });
    if (data.workoutDone) summaryParts.push("ورزش انجام شد 💪");
    if (data.waterCups !== undefined) summaryParts.push(`${data.waterCups} لیوان آب`);
    if (data.dietStatus) summaryParts.push(`تغذیه ${data.dietStatus}`);
  }

  await logAgentActivity(
    ctx,
    "fitness.logged",
    `🤖 ایجنت «${ctx.agentName}» فیتنس را ثبت کرد: ${summaryParts.join("، ")}`,
    "DailyHabit",
    habit?.id ?? weightLogId ?? undefined,
  );

  return NextResponse.json(
    {
      weightLogId,
      weightKg: data.weightKg ?? null,
      habit: habit
        ? {
            date: habit.date.toISOString(),
            workoutDone: habit.workoutDone,
            dietStatus: habit.dietStatus,
            waterCups: habit.waterCups,
          }
        : null,
    },
    { status: 201 },
  );
}
