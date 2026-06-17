// GET  /api/my-foods       — list the user's custom meals (with ingredients)
// POST /api/my-foods       — create a new custom meal

import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();
    const meals = await prisma.customMeal.findMany({
      where: { userId: uid },
      include: { ingredients: { orderBy: { sortOrder: "asc" } } },
      orderBy: { updatedAt: "desc" },
    });
    return meals;
  });
}

export async function POST(req: Request) {
  return handler(async () => {
    const uid = await requireUserId();
    const { name, description, ingredients } = await req.json();

    if (!name?.trim()) throw new Error("Name is required");

    const meal = await prisma.customMeal.create({
      data: {
        userId: uid,
        name: name.trim(),
        description: description?.trim() ?? null,
        ingredients: {
          create: (ingredients ?? []).map((ing: any, i: number) => ({
            name: ing.name ?? "",
            calories: Number(ing.calories) || 0,
            protein: Number(ing.protein) || 0,
            carbs: Number(ing.carbs) || 0,
            fat: Number(ing.fat) || 0,
            fiber: Number(ing.fiber) || 0,
            addedSugar: Number(ing.addedSugar) || 0,
            servingNotes: ing.servingNotes?.trim() ?? null,
            sortOrder: i,
          })),
        },
      },
      include: { ingredients: { orderBy: { sortOrder: "asc" } } },
    });

    return meal;
  });
}
