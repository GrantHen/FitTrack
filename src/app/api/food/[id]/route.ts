import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recomputeDailySummary } from "@/lib/summary";

const NUM = ["calories", "protein", "carbs", "fat", "addedSugar", "fiber"] as const;

async function owned(uid: string, id: string) {
  const e = await prisma.foodEntry.findUnique({ where: { id } });
  if (!e || e.userId !== uid) return null;
  return e;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const existing = await owned(uid, id);
    if (!existing) throw new Error("Not found");
    const body = await req.json().catch(() => ({}));

    const data: Record<string, unknown> = {};
    if (body.name != null) data.name = String(body.name);
    if (body.servingNotes !== undefined)
      data.servingNotes = body.servingNotes ? String(body.servingNotes) : null;
    for (const k of NUM) if (body[k] != null) data[k] = Math.max(0, Number(body[k]) || 0);

    const updated = await prisma.foodEntry.update({ where: { id }, data });
    await recomputeDailySummary(uid, existing.date);
    return updated;
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const existing = await owned(uid, id);
    if (!existing) throw new Error("Not found");
    await prisma.foodEntry.delete({ where: { id } });
    await recomputeDailySummary(uid, existing.date);
    return { ok: true };
  });
}
