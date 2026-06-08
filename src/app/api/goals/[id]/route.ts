import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function owned(uid: string, id: string) {
  const g = await prisma.dailyGoal.findUnique({ where: { id } });
  return g && g.userId === uid ? g : null;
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
    if (body.title != null) data.title = String(body.title);
    if (body.description !== undefined)
      data.description = body.description ? String(body.description) : null;
    if (body.repeating != null) data.repeating = !!body.repeating;
    if (body.active != null) data.active = !!body.active;
    if (body.sortOrder != null) data.sortOrder = Number(body.sortOrder);
    return prisma.dailyGoal.update({ where: { id }, data });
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
    await prisma.dailyGoal.delete({ where: { id } });
    return { ok: true };
  });
}
