import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, todayStr } from "@/lib/dates";

// GET ?days=30 -> per-day rollups from the DailySummary cache, plus which days
// had a workout. This is the read that future charts/analytics hang off of.
export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 30));
    const end = todayStr();
    const start = addDays(end, -(days - 1));

    const [summaries, workouts] = await Promise.all([
      prisma.dailySummary.findMany({
        where: { userId: uid, date: { gte: start, lte: end } },
        orderBy: { date: "desc" },
      }),
      prisma.workout.findMany({
        where: { userId: uid, date: { gte: start, lte: end } },
        select: { date: true },
      }),
    ]);

    const workoutDays = new Set(workouts.map((w: { date: string }) => w.date));
    return {
      start,
      end,
      days: summaries.map((s: { date: string }) => ({
        ...s,
        hasWorkout: workoutDays.has(s.date),
      })),
    };
  });
}
