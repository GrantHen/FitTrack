import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";
import { recomputeDailySummary } from "@/lib/summary";

// POST { amountMl, date? } adds water. Negative amountMl removes (undo a tap).
export async function POST(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const body = await req.json().catch(() => ({}));
    const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();
    const amountMl = Math.round(Number(body.amountMl) || 0);

    if (amountMl < 0) {
      // Undo: remove the most recent positive entry for the day.
      const last = await prisma.waterEntry.findFirst({
        where: { userId: uid, date, amountMl: { gt: 0 } },
        orderBy: { loggedAt: "desc" },
      });
      if (last) await prisma.waterEntry.delete({ where: { id: last.id } });
    } else if (amountMl > 0) {
      await prisma.waterEntry.create({ data: { userId: uid, date, amountMl } });
    }

    await recomputeDailySummary(uid, date);
    const entries = await prisma.waterEntry.findMany({ where: { userId: uid, date } });
    return {
      date,
      total: entries.reduce((a: number, w: { amountMl: number }) => a + w.amountMl, 0),
    };
  });
}
