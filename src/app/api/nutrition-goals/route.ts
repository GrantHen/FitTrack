import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();
    return prisma.nutritionGoal.findUnique({ where: { userId: uid } });
  });
}

const FIELDS = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "addedSugar",
  "fiber",
  "water",
] as const;

export async function PUT(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const body = await req.json().catch(() => ({}));
    const data: Record<string, number> = {};
    for (const f of FIELDS) {
      if (body[f] != null) data[f] = Math.max(0, Math.round(Number(body[f])));
    }
    return prisma.nutritionGoal.upsert({
      where: { userId: uid },
      update: data,
      create: { userId: uid, ...data },
    });
  });
}
