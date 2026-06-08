import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";
import { recomputeDailySummary } from "@/lib/summary";

export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const date = req.nextUrl.searchParams.get("date") ?? todayStr();
    return prisma.foodEntry.findMany({
      where: { userId: uid, date },
      orderBy: { loggedAt: "asc" },
    });
  });
}

const NUM = ["calories", "protein", "carbs", "fat", "addedSugar", "fiber"] as const;

export async function POST(req: NextRequest) {
  const uid = await requireUserId();
  const body = await req.json().catch(() => ({}));
  if (!body.name) return badRequest("Food name is required");
  const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();

  return handler(async () => {
    const data: Record<string, number> = {};
    for (const k of NUM) data[k] = Math.max(0, Number(body[k]) || 0);
    const entry = await prisma.foodEntry.create({
      data: {
        userId: uid,
        date,
        name: String(body.name),
        servingNotes: body.servingNotes ? String(body.servingNotes) : null,
        ...data,
      },
    });
    await recomputeDailySummary(uid, date);
    return entry;
  });
}
