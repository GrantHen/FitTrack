// GET /api/admin/users/[id] — get a specific user's full profile + recent data
// Admin only (read-only view)

import { handler } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return handler(async () => {
    await requireAdmin();

    const user = await prisma.user.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        profile: true,
        nutritionGoal: true,
      },
    });
    if (!user) throw new Error("User not found");

    // Recent 7 days of food + sleep
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);

    const [recentFood, recentSleep, recentWeights, recentWater] = await Promise.all([
      prisma.foodEntry.findMany({
        where: { userId: params.id, date: { gte: weekAgo } },
        orderBy: [{ date: "desc" }, { loggedAt: "desc" }],
        take: 50,
      }),
      prisma.sleepEntry.findMany({
        where: { userId: params.id, date: { gte: weekAgo } },
        orderBy: { date: "desc" },
      }),
      prisma.bodyWeightEntry.findMany({
        where: { userId: params.id },
        orderBy: { date: "desc" },
        take: 30,
      }),
      prisma.waterEntry.findMany({
        where: { userId: params.id, date: { gte: weekAgo } },
        orderBy: [{ date: "desc" }, { loggedAt: "desc" }],
      }),
    ]);

    return {
      user,
      recentFood,
      recentSleep,
      recentWeights,
      recentWater,
    };
  });
}
