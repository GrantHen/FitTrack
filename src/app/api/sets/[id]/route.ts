import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function owned(uid: string, id: string) {
  const s = await prisma.workoutSet.findUnique({
    where: { id },
    include: { exercise: { include: { workout: true } } },
  });
  return s && s.exercise.workout.userId === uid ? s : null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    if (!(await owned(uid, id))) throw new Error("Not found");
    const body = await req.json().catch(() => ({}));
    const data: Record<string, unknown> = {};
    if (body.reps != null) data.reps = Math.max(0, Math.round(Number(body.reps)));
    if (body.weight != null) data.weight = Math.max(0, Number(body.weight));
    if (body.unit != null) data.unit = body.unit === "kg" ? "kg" : "lb";
    if (body.isWarmup != null) data.isWarmup = !!body.isWarmup;
    if (body.completed != null) data.completed = !!body.completed;
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;
    return prisma.workoutSet.update({ where: { id }, data });
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return handler(async () => {
    const { id } = await params;
    const uid = await requireUserId();
    if (!(await owned(uid, id))) throw new Error("Not found");
    await prisma.workoutSet.delete({ where: { id } });
    return { ok: true };
  });
}
