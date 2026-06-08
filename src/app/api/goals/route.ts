import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayStr } from "@/lib/dates";
import { getGoalsForDate } from "@/lib/summary";

// GET ?date= -> habits that apply on that date, with completion state.
export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const date = req.nextUrl.searchParams.get("date") ?? todayStr();
    const { goals, completed, total } = await getGoalsForDate(uid, date);
    return {
      date,
      completed,
      total,
      items: goals.map((g) => ({
        id: g.id,
        title: g.title,
        description: g.description,
        repeating: g.repeating,
        completed: g.completions[0]?.completed === true,
      })),
    };
  });
}

// POST { title, description?, repeating, date? } -> create a habit/goal.
export async function POST(req: NextRequest) {
  const uid = await requireUserId();
  const body = await req.json().catch(() => ({}));
  if (!body.title) return badRequest("Title is required");

  return handler(async () => {
    const repeating = body.repeating !== false; // default repeating
    const count = await prisma.dailyGoal.count({ where: { userId: uid } });
    return prisma.dailyGoal.create({
      data: {
        userId: uid,
        title: String(body.title),
        description: body.description ? String(body.description) : null,
        repeating,
        date: repeating ? null : body.date ?? todayStr(),
        sortOrder: count,
      },
    });
  });
}
