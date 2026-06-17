// GET /api/food/recent
// Returns the user's most-recently-logged distinct foods (last 14 days).
// Deduplicates by name — keeps the most recent entry for each name so the
// caller can re-log at the same nutrition values.

import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();

    const start = new Date();
    start.setDate(start.getDate() - 13);
    const startDate = start.toISOString().slice(0, 10);

    const entries = await prisma.foodEntry.findMany({
      where: { userId: uid, date: { gte: startDate } },
      orderBy: { loggedAt: "desc" },
    });

    // Deduplicate by name — keep the most recent (first in desc-sorted list)
    const seen = new Set<string>();
    const unique = entries.filter((e) => {
      const key = e.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Return max 20 recent unique foods
    return unique.slice(0, 20).map((e) => ({
      name: e.name,
      calories: e.calories,
      protein: e.protein,
      carbs: e.carbs,
      fat: e.fat,
      fiber: e.fiber,
      addedSugar: e.addedSugar,
      servingNotes: e.servingNotes,
    }));
  });
}
