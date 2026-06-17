// Sleep debt API — GET /api/sleep/debt
//
// Model (research basis):
//   Walker, M. (2017) "Why We Sleep" — 14-day rolling cumulative debt.
//   Van Dongen et al. (2003) — cumulative deficit impairs performance as severely
//     as total sleep deprivation after 10-14 days of restriction.
//   NSF (Hirshkowitz et al. 2015) — 8-10 h for ages 18-25; default 8.5 h.
//
// Formula:
//   daily_deficit_min[d] = targetSleepMin − actualSleepMin[d]
//     negative = surplus (this night more than offset the target)
//   14_day_debt = max(0, Σ daily_deficit_min over the window)
//
// Missing days: use the user's rolling average (from logged days in the window)
//   instead of 0. This prevents sparse data from wildly inflating debt.
//   Returns sparseData=true when fewer than 7 of 14 days are logged.

import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

const WINDOW = 14; // days

function daysAgoStr(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();

    // Get user's sleep target
    const profile = await prisma.userProfile.findUnique({ where: { userId: uid } });
    const targetMin = profile?.targetSleepMin ?? 510; // default 8.5 h

    // Fetch last WINDOW days of sleep entries
    const startDate = daysAgoStr(WINDOW - 1);
    const entries = await prisma.sleepEntry.findMany({
      where: { userId: uid, date: { gte: startDate } },
      orderBy: { date: "asc" },
    });

    // Build a map date → entry for quick lookup
    const byDate = new Map(entries.map((e) => [e.date, e]));

    // Calculate rolling average from logged days — used to fill missing days
    const loggedDurations = entries.map((e) => e.durationMin).filter((d) => d > 0);
    const avgDurationMin =
      loggedDurations.length > 0
        ? Math.round(loggedDurations.reduce((s, d) => s + d, 0) / loggedDurations.length)
        : targetMin; // if no data at all, assume target so debt doesn't inflate

    // Build the 14-day array (oldest → newest)
    const window: {
      date: string;
      durationMin: number;
      quality: number;
      deficitMin: number;
      estimated: boolean;
    }[] = [];

    for (let i = WINDOW - 1; i >= 0; i--) {
      const date = daysAgoStr(i);
      const entry = byDate.get(date);
      const estimated = !entry;
      // Use actual value or rolling average for missing days
      const durationMin = entry?.durationMin ?? avgDurationMin;
      const quality = entry?.quality ?? 0;
      const deficitMin = targetMin - durationMin;
      window.push({ date, durationMin, quality, deficitMin, estimated });
    }

    // Total rolling debt (clamped to 0 — you can't go "negative debt")
    const rawDebt = window.reduce((sum, d) => sum + d.deficitMin, 0);
    const debtMin = Math.max(0, rawDebt);

    const loggedCount = entries.length;
    const sparseData = loggedCount < 7; // warn if more than half the window is estimated

    return {
      debtMin,
      avgDurationMin: loggedDurations.length > 0 ? avgDurationMin : 0,
      targetMin,
      entries: window,
      loggedCount,
      sparseData,
    };
  });
}
