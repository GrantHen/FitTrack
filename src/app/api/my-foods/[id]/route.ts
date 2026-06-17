// PUT    /api/my-foods/[id]  — replace a custom meal's name/description/ingredients
// DELETE /api/my-foods/[id]  — delete a custom meal

import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const { name, description, ingredients } = await req.json();

    // Verify ownership
    const existing = await prisma.customMeal.findFirst({ where: { id, userId: uid } });
    if (!existing) throw new Error("Not found");

    // Delete old ingredients and recreate (simpler than diffing)
    await prisma.customMealIngredient.deleteMany({ where: { mealId: id } });

    const meal = await prisma.customMeal.update({
      where: { id },
      data: {
        name: name?.trim() ?? existing.name,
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

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const existing = await prisma.customMeal.findFirst({ where: { id, userId: uid } });
    if (!existing) throw new Error("Not found");

    await prisma.customMeal.delete({ where: { id } });
    return { ok: true };
  });
}
