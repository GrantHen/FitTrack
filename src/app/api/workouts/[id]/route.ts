import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function owned(uid: string, id: string) {
  const w = await prisma.workout.findUnique({ where: { id } });
  return w && w.userId === uid ? w : null;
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
    if (body.name !== undefined) data.name = body.name ? String(body.name) : null;
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;
    return prisma.workout.update({ where: { id }, data });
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
    await prisma.workout.delete({ where: { id } });
    return { ok: true };
  });
}
