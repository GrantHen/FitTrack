import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Local YYYY-MM-DD helpers (kept standalone so seed has no app imports).
function toDateStr(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
}

async function main() {
  const email = process.env.SEED_USER_EMAIL ?? "you@example.com";
  const password = process.env.SEED_USER_PASSWORD ?? "change-me-now";
  const passwordHash = await bcrypt.hash(password, 10);

  // --- User (idempotent) ---
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, name: "You" },
  });
  console.log(`User ready: ${email}`);

  // --- Nutrition goals ---
  await prisma.nutritionGoal.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      calories: 2300,
      protein: 180,
      carbs: 230,
      fat: 70,
      addedSugar: 35,
      fiber: 30,
      water: 3000,
    },
  });

  // --- Habits / daily goals (repeating) ---
  const habits = [
    "Drink 3L water",
    "Hit protein goal",
    "Walk 8,000 steps",
    "Study for 1 hour",
    "Stretch 10 min",
    "In bed by 11pm",
  ];
  // Clear & reseed habits for a clean demo state.
  await prisma.dailyGoal.deleteMany({ where: { userId: user.id } });
  for (let i = 0; i < habits.length; i++) {
    await prisma.dailyGoal.create({
      data: {
        userId: user.id,
        title: habits[i],
        repeating: true,
        active: true,
        sortOrder: i,
      },
    });
  }

  // --- Today's food entries (demo) ---
  const today = toDateStr(new Date());
  await prisma.foodEntry.deleteMany({ where: { userId: user.id, date: today } });
  const foods = [
    { name: "Oatmeal + whey", calories: 420, protein: 38, carbs: 55, fat: 8, addedSugar: 5, fiber: 8 },
    { name: "Chicken & rice bowl", calories: 650, protein: 52, carbs: 70, fat: 14, addedSugar: 2, fiber: 6 },
    { name: "Greek yogurt + berries", calories: 220, protein: 20, carbs: 24, fat: 4, addedSugar: 9, fiber: 4 },
  ];
  for (const f of foods) {
    await prisma.foodEntry.create({ data: { userId: user.id, date: today, ...f } });
  }
  await prisma.waterEntry.deleteMany({ where: { userId: user.id, date: today } });
  for (let i = 0; i < 5; i++) {
    await prisma.waterEntry.create({ data: { userId: user.id, date: today, amountMl: 250 } });
  }

  // --- A sample workout today ---
  await prisma.workout.deleteMany({ where: { userId: user.id, date: today } });
  const workout = await prisma.workout.create({
    data: { userId: user.id, date: today, name: "Push Day" },
  });
  const bench = await prisma.exercise.create({
    data: { workoutId: workout.id, name: "Bench Press", muscleGroup: "Chest", sortOrder: 0 },
  });
  const sets = [
    { setNumber: 1, reps: 8, weight: 185 },
    { setNumber: 2, reps: 6, weight: 195 },
    { setNumber: 3, reps: 4, weight: 205 },
  ];
  for (const s of sets) {
    await prisma.workoutSet.create({ data: { exerciseId: bench.id, unit: "lb", ...s } });
  }

  // --- Body weight history (last 7 days) ---
  for (let i = 0; i < 7; i++) {
    const date = daysAgo(i);
    await prisma.bodyWeightEntry.upsert({
      where: { userId_date: { userId: user.id, date } },
      update: {},
      create: { userId: user.id, date, weight: 182 - i * 0.2, unit: "lb" },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
