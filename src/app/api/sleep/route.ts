import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";

// Parse "HH:MM" into total minutes since midnight
function timeToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// Calculate sleep duration, handling midnight crossover
function calcDuration(bedtime: string, wakeTime: string): number {
  let b = timeToMin(bedtime);
  let w = timeToMin(wakeTime);
  if (w <= b) w += 24 * 60; // crossed midnight
  return w - b;
}

export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const { searchParams } = new URL(req.url);
    const days = Math.min(Number(searchParams.get("days") ?? 14), 60);
    const entries = await prisma.sleepEntry.findMany({
      where: { userId: uid },
      orderBy: { date: "desc" },
      take: days,
    });
    return entries;
  });
}

export async function POST(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const body = await req.json().catch(() => ({}));
    const { bedtime, wakeTime, quality, notes } = body;
    const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();

    if (!bedtime || !wakeTime) return badRequest("bedtime and wakeTime are required");
    if (!/^\d{2}:\d{2}$/.test(bedtime) || !/^\d{2}:\d{2}$/.test(wakeTime)) {
      return badRequest("Times must be HH:MM format");
    }

    const durationMin = calcDuration(bedtime, wakeTime);
    if (durationMin < 60 || durationMin > 18 * 60) {
      return badRequest("Duration must be between 1 and 18 hours");
    }

    const entry = await prisma.sleepEntry.upsert({
      where: { userId_date: { userId: uid, date } },
      create: {
        userId: uid, date, bedtime, wakeTime, durationMin,
        quality: Math.min(5, Math.max(1, Number(quality) || 3)),
        notes: notes ? String(notes) : null,
      },
      update: {
        bedtime, wakeTime, durationMin,
        quality: Math.min(5, Math.max(1, Number(quality) || 3)),
        notes: notes ? String(notes) : null,
      },
    });
    return entry;
  });
}
