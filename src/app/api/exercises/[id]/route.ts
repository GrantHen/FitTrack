import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function owned(uid: string, id: string) {
  const e = await prisma.exercise.findUnique({
    where: { id },
    include: { workout: true },
  });
  return e && e.workout.userId === uid ? e : null;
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
    if (body.name != null) data.name = String(body.name);
    if (body.muscleGroup !== undefined)
      data.muscleGroup = body.muscleGroup ? String(body.muscleGroup) : null;
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;
    return prisma.exercise.update({ where: { id }, data });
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
    await prisma.exercise.delete({ where: { id } });
    return { ok: true };
  });
}
