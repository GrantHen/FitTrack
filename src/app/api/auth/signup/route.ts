import { NextRequest, NextResponse } from "next/server";
import { hashPassword, makeSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calcMacros, ActivityLevel, FitnessGoal } from "@/lib/macros";

const COOKIE = "fittrack_session";
const cookieSecure = process.env.COOKIE_SECURE === "true";

function calcAge(birthDate: string): number {
  const b = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

function suggestedSleepMin(age: number): number {
  if (age < 18) return 570;
  if (age <= 25) return 510;
  return 450;
}

function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  console.log("[signup] POST received");

  let body: Record<string, any> = {};
  try {
    body = await req.json();
  } catch {
    return err("Invalid request body");
  }

  const { name, email, password, birthDate, heightCm, weightKg, weightUnit,
          sex, activityLevel, fitnessGoal } = body;

  // ── Validation ──────────────────────────────────────────────────────────────
  if (!email || !password) return err("Email and password are required");
  if (password.length < 8) return err("Password must be at least 8 characters");
  if (!name?.trim()) return err("Name is required");

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return err("An account with that email already exists");
  } catch (e) {
    console.error("[signup] DB check failed:", e);
    return err("Database error", 500);
  }

  // ── Create user ─────────────────────────────────────────────────────────────
  let user;
  try {
    const passwordHash = await hashPassword(password);
    user = await prisma.user.create({
      data: { email, passwordHash, name: name.trim() },
    });
    console.log("[signup] Created user:", user.id);
  } catch (e) {
    console.error("[signup] User create failed:", e);
    return err("Failed to create account", 500);
  }

  // ── Calculate personalised goals ────────────────────────────────────────────
  let macros = null;
  if (weightKg && heightCm && birthDate && sex) {
    try {
      const age = calcAge(birthDate);
      const wKg = Number(weightUnit === "lb" ? weightKg * 0.453592 : weightKg);
      macros = calcMacros(
        wKg, Number(heightCm), age, sex as "male" | "female",
        (activityLevel ?? "moderate") as ActivityLevel,
        (fitnessGoal ?? "maintain") as FitnessGoal,
      );
    } catch (e) {
      console.error("[signup] calcMacros failed:", e);
      // non-fatal — fall through to defaults
    }
  }

  // ── Nutrition goals ─────────────────────────────────────────────────────────
  try {
    await prisma.nutritionGoal.create({
      data: {
        userId:     user.id,
        calories:   macros?.calories   ?? 2200,
        protein:    macros?.protein    ?? 160,
        carbs:      macros?.carbs      ?? 220,
        fat:        macros?.fat        ?? 60,
        addedSugar: macros?.addedSugar ?? 35,
        fiber:      macros?.fiber      ?? 30,
        water:      macros?.water      ?? 2500,
      },
    });
  } catch (e) {
    console.error("[signup] NutritionGoal create failed:", e);
    return err("Failed to create nutrition goals", 500);
  }

  // ── Profile ─────────────────────────────────────────────────────────────────
  try {
    const age = birthDate ? calcAge(birthDate) : null;
    await prisma.userProfile.create({
      data: {
        userId:           user.id,
        birthDate:        birthDate      ?? null,
        heightCm:         heightCm       ? Number(heightCm) : null,
        startingWeightKg: weightKg       ? Number(weightUnit === "lb" ? weightKg * 0.453592 : weightKg) : null,
        sex:              sex            ?? null,
        activityLevel:    activityLevel  ?? "moderate",
        fitnessGoal:      fitnessGoal    ?? "maintain",
        weightUnit:       weightUnit     ?? "lb",
        targetSleepMin:   age !== null   ? suggestedSleepMin(age) : 510,
      },
    });
  } catch (e) {
    console.error("[signup] UserProfile create failed:", e);
    return err("Failed to save profile", 500);
  }

  // ── Session cookie ───────────────────────────────────────────────────────────
  let token: string;
  try {
    token = await makeSessionToken(user.id);
  } catch (e) {
    console.error("[signup] makeSessionToken failed:", e);
    return err("Failed to create session", 500);
  }

  const sessionDays = Number(process.env.SESSION_DAYS ?? 30);
  const res = NextResponse.json({ id: user.id, email: user.email, name: user.name, macros });
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDays * 24 * 60 * 60,
  });

  console.log("[signup] Success for:", user.email);
  return res;
}
