// GET /api/admin/users — list all users with basic stats
// Admin only (grantscotthenderson@gmail.com)

import { handler } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

export async function GET() {
  return handler(async () => {
    await requireAdmin();

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        _count: {
          select: {
            foodEntries: true,
            sleepEntries: true,
            workouts: true,
            bodyWeights: true,
            waterEntries: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Get last activity date per user (most recent food entry date)
    const lastActivity = await prisma.foodEntry.groupBy({
      by: ["userId"],
      _max: { date: true },
    });
    const lastMap = new Map(lastActivity.map((r) => [r.userId, r._max.date]));

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      createdAt: u.createdAt,
      lastActive: lastMap.get(u.id) ?? null,
      stats: {
        foodEntries: u._count.foodEntries,
        sleepEntries: u._count.sleepEntries,
        workouts: u._count.workouts,
        bodyWeights: u._count.bodyWeights,
        waterEntries: u._count.waterEntries,
      },
    }));
  });
}
