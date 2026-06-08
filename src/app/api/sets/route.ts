import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

// POST { exerciseId, reps, weight, unit?, isWarmup? } -> add a set.
// setNumber is auto-incremented within the exercise.
export async function POST(req: NextRequest) {
  const uid = await requireUserId();
  const body = await req.json().catch(() => ({}));
  if (!body.exerciseId) return badRequest("exerciseId is required");

  return handler(async () => {
    const exercise = await prisma.exercise.findUnique({
      where: { id: body.exerciseId },
      include: { workout: true, sets: true },
    });
    if (!exercise || exercise.workout.userId !== uid) throw new Error("Not found");

    const nextNum =
      exercise.sets.reduce(
        (m: number, s: { setNumber: number }) => Math.max(m, s.setNumber),
        0
      ) + 1;

    return prisma.workoutSet.create({
      data: {
        exerciseId: body.exerciseId,
        setNumber: nextNum,
        reps: Math.max(0, Math.round(Number(body.reps) || 0)),
        weight: Math.max(0, Number(body.weight) || 0),
        unit: body.unit === "kg" ? "kg" : "lb",
        isWarmup: !!body.isWarmup,
        notes: body.notes ? String(body.notes) : null,
      },
    });
  });
}
