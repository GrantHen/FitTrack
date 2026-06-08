import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

function timeToMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function calcDuration(b: string, w: string) {
  let bm = timeToMin(b), wm = timeToMin(w);
  if (wm <= bm) wm += 24 * 60;
  return wm - bm;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const entry = await prisma.sleepEntry.findUnique({ where: { id } });
    if (!entry || entry.userId !== uid) throw new Error("Not found");

    const body = await req.json().catch(() => ({}));
    const data: Record<string, unknown> = {};
    const bedtime = body.bedtime ?? entry.bedtime;
    const wakeTime = body.wakeTime ?? entry.wakeTime;
    if (body.bedtime) data.bedtime = body.bedtime;
    if (body.wakeTime) data.wakeTime = body.wakeTime;
    if (body.bedtime || body.wakeTime) data.durationMin = calcDuration(bedtime, wakeTime);
    if (body.quality != null) data.quality = Math.min(5, Math.max(1, Number(body.quality)));
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;

    return prisma.sleepEntry.update({ where: { id }, data });
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    const entry = await prisma.sleepEntry.findUnique({ where: { id } });
    if (!entry || entry.userId !== uid) throw new Error("Not found");
    await prisma.sleepEntry.delete({ where: { id } });
    return { ok: true };
  });
}
