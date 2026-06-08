import { prisma } from "./db";
import { Totals, HabitGoal } from "./types";

// Recompute and upsert the DailySummary cache for a given user+date.
// Call this after any food/water/bodyweight/goal change for that date.
// It is cheap (a handful of indexed aggregates) and keeps history fast.
export async function recomputeDailySummary(userId: string, date: string) {
  const [foods, water, goal, bodyWeight, goalsState] = await Promise.all([
    prisma.foodEntry.findMany({ where: { userId, date } }),
    prisma.waterEntry.findMany({ where: { userId, date } }),
    prisma.nutritionGoal.findUnique({ where: { userId } }),
    prisma.bodyWeightEntry.findUnique({ where: { userId_date: { userId, date } } }),
    getGoalsForDate(userId, date),
  ]);

  const t: Totals = (foods as Totals[]).reduce(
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

  const totalWater = water.reduce(
    (a: number, w: { amountMl: number }) => a + w.amountMl,
    0
  );

  const data = {
    totalCalories: t.calories,
    totalProtein: t.protein,
    totalCarbs: t.carbs,
    totalFat: t.fat,
    totalAddedSugar: t.addedSugar,
    totalFiber: t.fiber,
    totalWater,
    goalCalories: goal?.calories ?? 0,
    goalProtein: goal?.protein ?? 0,
    goalCarbs: goal?.carbs ?? 0,
    goalFat: goal?.fat ?? 0,
    goalAddedSugar: goal?.addedSugar ?? 0,
    goalFiber: goal?.fiber ?? 0,
    goalWater: goal?.water ?? 0,
    goalsCompleted: goalsState.completed,
    goalsTotal: goalsState.total,
    bodyWeight: bodyWeight?.weight ?? null,
  };

  return prisma.dailySummary.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, ...data },
    update: data,
  });
}

// How many habits applied on `date`, and how many were completed.
// Applies repeating active goals + one-time goals scheduled for that date.
export async function getGoalsForDate(userId: string, date: string) {
  const goals: HabitGoal[] = await prisma.dailyGoal.findMany({
    where: {
      userId,
      active: true,
      OR: [{ repeating: true }, { repeating: false, date }],
    },
    include: { completions: { where: { date } } },
  });

  const total = goals.length;
  const completed = goals.filter(
    (g: HabitGoal) => g.completions[0]?.completed === true
  ).length;

  return { total, completed, goals };
}
