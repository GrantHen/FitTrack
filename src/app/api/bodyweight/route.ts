import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidDateStr, todayStr } from "@/lib/dates";
import { recomputeDailySummary } from "@/lib/summary";

// GET ?date=YYYY-MM-DD -> single entry (or null)
// GET ?start&end       -> entries in range (for trend chart)
export async function GET(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const date = req.nextUrl.searchParams.get("date");
    if (date) {
      const entry = await prisma.bodyWeightEntry.findUnique({
        where: { userId_date: { userId: uid, date } },
      });
      return entry ?? null;
    }
    const start = req.nextUrl.searchParams.get("start");
    const end = req.nextUrl.searchParams.get("end");
    const where: any = { userId: uid };
    if (start && end) where.date = { gte: start, lte: end };
    return prisma.bodyWeightEntry.findMany({ where, orderBy: { date: "asc" } });
  });
}

// POST { weight, date?, unit?, note? } -> upsert (alias for PUT)
export async function POST(req: NextRequest) {
  return PUT(req);
}

// PUT { weight, date?, unit?, note? } -> one entry per day (upsert).
export async function PUT(req: NextRequest) {
  const uid = await requireUserId();
  const body = await req.json().catch(() => ({}));
  if (body.weight == null) return badRequest("Weight is required");
  const date = body.date && isValidDateStr(body.date) ? body.date : todayStr();

  return handler(async () => {
    const entry = await prisma.bodyWeightEntry.upsert({
      where: { userId_date: { userId: uid, date } },
      create: {
        userId: uid,
        date,
        weight: Number(body.weight),
        unit: body.unit ?? "lb",
        note: body.note ?? null,
      },
      update: { weight: Number(body.weight), unit: body.unit ?? undefined, note: body.note ?? null },
    });
    await recomputeDailySummary(uid, date);
    return entry;
  });
}
