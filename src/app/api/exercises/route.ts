import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

// POST { workoutId, name, muscleGroup? } -> add an exercise to a workout.
export async function POST(req: NextRequest) {
  const uid = await requireUserId();
  const body = await req.json().catch(() => ({}));
  if (!body.workoutId || !body.name)
    return badRequest("workoutId and name are required");

  return handler(async () => {
    const workout = await prisma.workout.findUnique({ where: { id: body.workoutId } });
    if (!workout || workout.userId !== uid) throw new Error("Not found");
    const count = await prisma.exercise.count({ where: { workoutId: body.workoutId } });
    return prisma.exercise.create({
      data: {
        workoutId: body.workoutId,
        name: String(body.name),
        muscleGroup: body.muscleGroup ? String(body.muscleGroup) : null,
        notes: body.notes ? String(body.notes) : null,
        sortOrder: count,
      },
      include: { sets: true },
    });
  });
}
