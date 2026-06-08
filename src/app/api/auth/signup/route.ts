import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { hashPassword, createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calcMacros, ActivityLevel, FitnessGoal } from "@/lib/macros";

function calcAge(birthDate: string): number {
  const b = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

function suggestedSleepMin(age: number): number {
  if (age < 18) return 570; // 9.5 h
  if (age <= 25) return 510; // 8.5 h
  return 450;               // 7.5 h
}

export async function POST(req: NextRequest) {
  return handler(async () => {
    const body = await req.json().catch(() => ({}));
    const { name, email, password, birthDate, heightCm, weightKg, weightUnit,
            sex, activityLevel, fitnessGoal } = body;

    // ── Validation ────────────────────────────────────────────────────────────
    if (!email || !password) return badRequest("Email and password are required");
    if (password.length < 8) return badRequest("Password must be at least 8 characters");
    if (!name?.trim()) return badRequest("Name is required");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return badRequest("An account with that email already exists");

    // ── Create user ───────────────────────────────────────────────────────────
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, passwordHash, name: name.trim() },
    });

    // ── Calculate personalised goals ──────────────────────────────────────────
    let macros = null;
    const hasBodyData = weightKg && heightCm && birthDate && sex;

    if (hasBodyData) {
      const age = calcAge(birthDate);
      const wKg = Number(weightUnit === "lb" ? weightKg * 0.453592 : weightKg);
      macros = calcMacros(
        wKg,
        Number(heightCm),
        age,
        sex as "male" | "female",
        (activityLevel ?? "moderate") as ActivityLevel,
        (fitnessGoal ?? "maintain") as FitnessGoal
      );
    }

    // ── Create nutrition goals (personalised or sensible defaults) ────────────
    await prisma.nutritionGoal.create({
      data: {
        userId: user.id,
        calories:   macros?.calories   ?? 2200,
        protein:    macros?.protein    ?? 160,
        carbs:      macros?.carbs      ?? 220,
        fat:        macros?.fat        ?? 60,
        addedSugar: macros?.addedSugar ?? 35,
        fiber:      macros?.fiber      ?? 30,
        water:      macros?.water      ?? 2500,
      },
    });

    // ── Create profile ────────────────────────────────────────────────────────
    const age = birthDate ? calcAge(birthDate) : null;
    await prisma.userProfile.create({
      data: {
        userId: user.id,
        birthDate:        birthDate   ?? null,
        heightCm:         heightCm    ? Number(heightCm)  : null,
        startingWeightKg: weightKg    ? Number(weightUnit === "lb" ? weightKg * 0.453592 : weightKg) : null,
        sex:              sex         ?? null,
        activityLevel:    activityLevel ?? "moderate",
        fitnessGoal:      fitnessGoal   ?? "maintain",
        weightUnit:       weightUnit    ?? "lb",
        targetSleepMin:   age !== null ? suggestedSleepMin(age) : 510,
      },
    });

    // ── Log them in immediately ───────────────────────────────────────────────
    await createSession(user.id);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      macros,
    };
  });
}
