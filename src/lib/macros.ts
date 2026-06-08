// ─── Macro calculation engine ─────────────────────────────────────────────────
//
// BMR:  Mifflin-St Jeor (1990) — most validated equation for general population
//   Male:   (10 × kg) + (6.25 × cm) − (5 × age) + 5
//   Female: (10 × kg) + (6.25 × cm) − (5 × age) − 161
//
// TDEE: BMR × activity multiplier (Ainsworth et al.)
//
// Protein target: 1.6–2.2 g/kg (Morton et al. 2018 meta-analysis)
//   We use 1.8 g/kg as the evidence-based sweet spot for body recomposition.
//   For fat loss we bump to 2.0 g/kg to preserve lean mass.
//
// Fat target: 25% of calories (minimum for hormone health)
// Carbs: remaining calories after protein + fat
// Added sugar ceiling: 10% of calories (WHO guideline)
// Fiber target: 14 g / 1000 kcal (Institute of Medicine)
// Water: 35 ml / kg body weight (EFSA guideline)

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "veryActive";
export type FitnessGoal = "loseFat" | "loseAggressively" | "maintain" | "leanBulk" | "bulk";

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary:  1.2,    // desk job, no exercise
  light:      1.375,  // 1-3 days/week
  moderate:   1.55,   // 3-5 days/week
  active:     1.725,  // 6-7 days/week
  veryActive: 1.9,    // physical job + daily training
};

const GOAL_ADJUSTMENTS: Record<FitnessGoal, number> = {
  loseAggressively: -750, // ~0.7 kg/week loss
  loseFat:          -500, // ~0.5 kg/week loss
  maintain:            0,
  leanBulk:          300, // ~0.2 kg/week gain (lean)
  bulk:              500, // ~0.4 kg/week gain
};

export function calcBMR(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: "male" | "female"
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  return sex === "male" ? base + 5 : base - 161;
}

export interface MacroTargets {
  bmr: number;
  tdee: number;
  calories: number;
  protein: number;  // g
  carbs: number;    // g
  fat: number;      // g
  fiber: number;    // g
  addedSugar: number; // g (ceiling)
  water: number;    // ml
}

export function calcMacros(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: "male" | "female",
  activity: ActivityLevel,
  goal: FitnessGoal
): MacroTargets {
  const bmr = Math.round(calcBMR(weightKg, heightCm, ageYears, sex));
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[activity]);
  const calories = Math.max(1200, tdee + GOAL_ADJUSTMENTS[goal]);

  // Higher protein during deficit to preserve muscle (Morton et al. 2018)
  const proteinPerKg = goal === "loseFat" || goal === "loseAggressively" ? 2.0 : 1.8;
  const protein = Math.round(weightKg * proteinPerKg);
  const proteinCals = protein * 4;

  const fat = Math.round((calories * 0.25) / 9); // 25% of cals from fat
  const fatCals = fat * 9;

  const carbs = Math.max(50, Math.round((calories - proteinCals - fatCals) / 4));

  const fiber = Math.round((calories / 1000) * 14);        // 14g per 1000 kcal (IoM)
  const addedSugar = Math.round((calories * 0.10) / 4);    // WHO: <10% of energy
  const water = Math.round(weightKg * 35);                  // EFSA: 35 ml/kg

  return { bmr, tdee, calories, protein, carbs, fat, fiber, addedSugar, water };
}

// Human-readable labels for the UI
export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary:  "Sedentary — desk job, little/no exercise",
  light:      "Lightly active — 1–3 workouts/week",
  moderate:   "Moderately active — 3–5 workouts/week",
  active:     "Very active — 6–7 workouts/week",
  veryActive: "Extremely active — physical job + daily training",
};

export const GOAL_LABELS: Record<FitnessGoal, { label: string; desc: string }> = {
  loseAggressively: { label: "Aggressive cut",   desc: "−750 kcal/day · ~0.7 kg/week loss" },
  loseFat:          { label: "Cut",              desc: "−500 kcal/day · ~0.5 kg/week loss" },
  maintain:         { label: "Maintain",         desc: "Eat at TDEE · body recomposition" },
  leanBulk:         { label: "Lean bulk",        desc: "+300 kcal/day · ~0.2 kg/week gain" },
  bulk:             { label: "Bulk",             desc: "+500 kcal/day · ~0.4 kg/week gain" },
};
