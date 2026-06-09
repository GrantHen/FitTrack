import { NextRequest } from "next/server";
import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

// NSF recommended sleep by age (Hirshkowitz et al. 2015)
function suggestedSleepMin(ageYears: number): number {
  if (ageYears < 18) return 9 * 60 + 30; // 14-17: 8-10 h → 9.5 h mid
  if (ageYears <= 25) return 8 * 60 + 30; // 18-25: 8-10 h → 8.5 h mid
  if (ageYears <= 64) return 7 * 60 + 30; // 26-64: 7-9 h → 7.5 h mid
  return 7 * 60 + 30;                      // 65+:   7-8 h → 7.5 h
}

function calcAge(birthDate: string): number | null {
  const b = new Date(birthDate);
  if (isNaN(b.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();
    const profile = await prisma.userProfile.findUnique({ where: { userId: uid } });
    const ageYears = profile?.birthDate ? calcAge(profile.birthDate) : null;
    return {
      birthDate: profile?.birthDate ?? null,
      heightCm: profile?.heightCm ?? null,
      targetSleepMin: profile?.targetSleepMin ?? 510,
      weightUnit: profile?.weightUnit ?? "lb",
      ifEnabled: profile?.ifEnabled ?? false,
      ifStart: profile?.ifStart ?? "12:00",
      ifEnd: profile?.ifEnd ?? "20:00",
      ageYears,
      suggestedSleepMin: ageYears != null ? suggestedSleepMin(ageYears) : 510,
    };
  });
}

export async function PUT(req: NextRequest) {
  return handler(async () => {
    const uid = await requireUserId();
    const body = await req.json().catch(() => ({}));

    const data: Record<string, unknown> = {};
    if (body.birthDate !== undefined)
      data.birthDate = body.birthDate ? String(body.birthDate) : null;
    if (body.heightCm != null)
      data.heightCm = Math.max(50, Math.min(300, Number(body.heightCm)));
    if (body.targetSleepMin != null)
      data.targetSleepMin = Math.max(240, Math.min(720, Number(body.targetSleepMin)));
    if (body.weightUnit != null)
      data.weightUnit = body.weightUnit === "kg" ? "kg" : "lb";
    if (body.ifEnabled != null)
      data.ifEnabled = Boolean(body.ifEnabled);
    if (body.ifStart != null)
      data.ifStart = String(body.ifStart);
    if (body.ifEnd != null)
      data.ifEnd = String(body.ifEnd);

    const profile = await prisma.userProfile.upsert({
      where: { userId: uid },
      create: { userId: uid, ...data },
      update: data,
    });

    const ageYears = profile.birthDate ? calcAge(profile.birthDate) : null;
    return {
      birthDate: profile.birthDate,
      heightCm: profile.heightCm,
      targetSleepMin: profile.targetSleepMin,
      weightUnit: profile.weightUnit,
      ifEnabled: profile.ifEnabled,
      ifStart: profile.ifStart ?? "12:00",
      ifEnd: profile.ifEnd ?? "20:00",
      ageYears,
      suggestedSleepMin: ageYears != null ? suggestedSleepMin(ageYears) : 510,
    };
  });
}
