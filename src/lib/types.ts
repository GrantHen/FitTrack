// Shared client/server types mirroring the API JSON shapes.

export type NutritionGoals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  addedSugar: number;
  fiber: number;
  water: number;
};

export type FoodEntry = {
  id: string;
  date: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  addedSugar: number;
  fiber: number;
  servingNotes: string | null;
  loggedAt: string;
};

export type Totals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  addedSugar: number;
  fiber: number;
};

export type GoalItem = {
  id: string;
  title: string;
  description: string | null;
  repeating: boolean;
  completed: boolean;
};

// A habit row joined with its completion(s) for a given date.
export type HabitGoal = {
  id: string;
  title: string;
  description: string | null;
  repeating: boolean;
  completions: { completed: boolean }[];
};

export type WorkoutSet = {
  id: string;
  setNumber: number;
  reps: number;
  weight: number;
  unit: string;
  isWarmup: boolean;
  completed: boolean;
};

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string | null;
  notes: string | null;
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  date: string;
  name: string | null;
  notes: string | null;
  exercises: Exercise[];
};

export type DayData = {
  date: string;
  nutrition: { goals: NutritionGoals | null; totals: Totals; entries: FoodEntry[] };
  water: { total: number; goal: number; entries: { id: string; amountMl: number }[] };
  goals: { completed: number; total: number; items: GoalItem[] };
  workouts: Workout[];
  bodyWeight: number | null;
};

export type SleepEntry = {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationMin: number;
  quality: number;
  notes: string | null;
};

export type SleepDebt = {
  debtMin: number;           // total 14-day rolling debt in minutes
  avgDurationMin: number;    // average nightly sleep over the window
  targetMin: number;         // user's nightly target
  entries: {
    date: string;
    durationMin: number;
    quality: number;
    deficitMin: number;      // negative = surplus
  }[];
};

export type UserProfile = {
  birthDate: string | null;
  heightCm: number | null;
  targetSleepMin: number;
  weightUnit: string;
  ageYears: number | null;   // derived server-side
};

export type DaySummary = {
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalAddedSugar: number;
  totalFiber: number;
  totalWater: number;
  goalCalories: number;
  goalProtein: number;
  goalsCompleted: number;
  goalsTotal: number;
  bodyWeight: number | null;
  hasWorkout: boolean;
};
