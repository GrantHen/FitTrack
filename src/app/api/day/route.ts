import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";
import { getGoalsForDate } from "@/lib/summary";
import { Totals } from "@/lib/types";

// One read that powers the Today / Nutrition / Goals / Lifting tabs for a date.
export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const date = req.nextUrl.searchParams.get("date") ?? todayStr();
    if (!isValidDateStr(date)) throw new Error("Invalid date");

    const [goalTargets, foods, water, workouts, bodyWeight, habits] =
      await Promise.all([
        prisma.nutritionGoal.findUnique({ where: { userId: uid } }),
        prisma.foodEntry.findMany({
          where: { userId: uid, date },
          orderBy: { loggedAt: "asc" },
        }),
        prisma.waterEntry.findMany({ where: { userId: uid, date } }),
        prisma.workout.findMany({
          where: { userId: uid, date },
          orderBy: { loggedAt: "asc" },
          include: {
            exercises: {
              orderBy: { sortOrder: "asc" },
              include: { sets: { orderBy: { setNumber: "asc" } } },
            },
          },
        }),
        prisma.bodyWeightEntry.findUnique({
          where: { userId_date: { userId: uid, date } },
        }),
        getGoalsForDate(uid, date),
      ]);

    const totals: Totals = (foods as Totals[]).reduce(
      (a: Totals, f: Totals) => ({
        calories: a.calories + f.calories,
        protein: a.protein + f.protein,
        carbs: a.carbs + f.carbs,
        fat: a.fat + f.fat,
        addedSugar: a.addedSugar + f.addedSugar,
        fiber: a.fiber + f.fiber,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, addedSugar: 0, fiber: 0 }
    );

    return {
      date,
      nutrition: { goals: goalTargets, totals, entries: foods },
      water: {
        total: water.reduce((a: number, w: { amountMl: number }) => a + w.amountMl, 0),
        goal: goalTargets?.water ?? 0,
        entries: water,
      },
      goals: {
        completed: habits.completed,
        total: habits.total,
        items: habits.goals.map((g) => ({
          id: g.id,
          title: g.title,
          description: g.description,
          repeating: g.repeating,
          completed: g.completions[0]?.completed === true,
        })),
      },
      workouts,
      bodyWeight: bodyWeight?.weight ?? null,
    };
  });
}
