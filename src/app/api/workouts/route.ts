import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";

export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const date = req.nextUrl.searchParams.get("date") ?? todayStr();
    return prisma.workout.findMany({
      where: { userId: uid, date },
      orderBy: { loggedAt: "asc" },
      include: {
        exercises: {
          orderBy: { sortOrder: "asc" },
          include: { sets: { orderBy: { setNumber: "asc" } } },
        },
      },
    });
  });
}

// POST { date?, name?, notes? } -> create an empty workout for the day.
export async function POST(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const body = await req.json().catch(() => ({}));
    const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();
    return prisma.workout.create({
      data: {
        userId: uid,
        date,
        name: body.name ? String(body.name) : null,
        notes: body.notes ? String(body.notes) : null,
      },
      include: { exercises: { include: { sets: true } } },
    });
  });
}
