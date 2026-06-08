import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";
import { recomputeDailySummary } from "@/lib/summary";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const goal = await prisma.dailyGoal.findUnique({ where: { id } });
    if (!goal || goal.userId !== uid) throw new Error("Not found");

    const body = await req.json().catch(() => ({}));
    const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();
    const completed = body.completed !== false;

    await prisma.goalCompletion.upsert({
      where: { goalId_date: { goalId: id, date } },
      create: {
        goalId: id,
        userId: uid,
        date,
        completed,
        completedAt: completed ? new Date() : null,
      },
      update: { completed, completedAt: completed ? new Date() : null },
    });

    await recomputeDailySummary(uid, date);
    return { ok: true, completed };
  });
}
