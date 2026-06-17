// POST /api/my-foods/[id]/log?date=YYYY-MM-DD
// Logs all ingredients of a custom meal as individual FoodEntry rows for the given date.

import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const { date } = await req.json();
    if (!date) throw new Error("date is required");

    // Verify ownership and fetch ingredients
    const meal = await prisma.customMeal.findFirst({
      where: { id, userId: uid },
      include: { ingredients: { orderBy: { sortOrder: "asc" } } },
    });
    if (!meal) throw new Error("Not found");

    // Create one FoodEntry per ingredient
    const entries = await Promise.all(
      meal.ingredients.map((ing) =>
        prisma.foodEntry.create({
          data: {
            userId: uid,
            date,
            name: `${meal.name} — ${ing.name}`,
            calories: ing.calories,
            protein: ing.protein,
            carbs: ing.carbs,
            fat: ing.fat,
            fiber: ing.fiber,
            addedSugar: ing.addedSugar,
            servingNotes: ing.servingNotes ?? undefined,
          },
        })
      )
    );

    // Recompute daily summary
    const totals = await prisma.foodEntry.aggregate({
      where: { userId: uid, date },
      _sum: { calories: true, protein: true, carbs: true, fat: true, addedSugar: true, fiber: true },
    });
    const water = await prisma.waterEntry.aggregate({
      where: { userId: uid, date },
      _sum: { amountMl: true },
    });
    const goals = await prisma.nutritionGoal.findUnique({ where: { userId: uid } });
    await prisma.dailySummary.upsert({
      where: { userId_date: { userId: uid, date } },
      create: {
        userId: uid, date,
        totalCalories: totals._sum.calories ?? 0,
        totalProtein: totals._sum.protein ?? 0,
        totalCarbs: totals._sum.carbs ?? 0,
        totalFat: totals._sum.fat ?? 0,
        totalAddedSugar: totals._sum.addedSugar ?? 0,
        totalFiber: totals._sum.fiber ?? 0,
        totalWater: water._sum.amountMl ?? 0,
        goalCalories: goals?.calories ?? 0,
        goalProtein: goals?.protein ?? 0,
        goalCarbs: goals?.carbs ?? 0,
        goalFat: goals?.fat ?? 0,
        goalAddedSugar: goals?.addedSugar ?? 0,
        goalFiber: goals?.fiber ?? 0,
        goalWater: goals?.water ?? 0,
      },
      update: {
        totalCalories: totals._sum.calories ?? 0,
        totalProtein: totals._sum.protein ?? 0,
        totalCarbs: totals._sum.carbs ?? 0,
        totalFat: totals._sum.fat ?? 0,
        totalAddedSugar: totals._sum.addedSugar ?? 0,
        totalFiber: totals._sum.fiber ?? 0,
        totalWater: water._sum.amountMl ?? 0,
      },
    });

    return { logged: entries.length };
  });
}
