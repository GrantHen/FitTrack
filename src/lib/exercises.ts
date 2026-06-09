// Canonical exercise library — common names used for consistent tracking.
// When a user picks from this list, the canonical name is stored so data
// aggregated across sessions stays consistent even if they'd have typed it
// differently.

export interface ExerciseTemplate {
  name: string;
  muscle: string;
}

export const EXERCISE_LIBRARY: ExerciseTemplate[] = [
  // Chest
  { name: "Bench Press", muscle: "Chest" },
  { name: "Incline Bench Press", muscle: "Chest" },
  { name: "Decline Bench Press", muscle: "Chest" },
  { name: "Dumbbell Fly", muscle: "Chest" },
  { name: "Cable Fly", muscle: "Chest" },
  { name: "Push-Up", muscle: "Chest" },
  { name: "Dips", muscle: "Chest" },
  // Back
  { name: "Deadlift", muscle: "Back" },
  { name: "Pull-Up", muscle: "Back" },
  { name: "Chin-Up", muscle: "Back" },
  { name: "Barbell Row", muscle: "Back" },
  { name: "Dumbbell Row", muscle: "Back" },
  { name: "Seated Cable Row", muscle: "Back" },
  { name: "Lat Pulldown", muscle: "Back" },
  { name: "T-Bar Row", muscle: "Back" },
  // Shoulders
  { name: "Overhead Press", muscle: "Shoulders" },
  { name: "Dumbbell Shoulder Press", muscle: "Shoulders" },
  { name: "Lateral Raise", muscle: "Shoulders" },
  { name: "Front Raise", muscle: "Shoulders" },
  { name: "Face Pull", muscle: "Shoulders" },
  { name: "Arnold Press", muscle: "Shoulders" },
  // Arms
  { name: "Barbell Curl", muscle: "Biceps" },
  { name: "Dumbbell Curl", muscle: "Biceps" },
  { name: "Hammer Curl", muscle: "Biceps" },
  { name: "Preacher Curl", muscle: "Biceps" },
  { name: "Tricep Pushdown", muscle: "Triceps" },
  { name: "Skull Crusher", muscle: "Triceps" },
  { name: "Overhead Tricep Extension", muscle: "Triceps" },
  { name: "Close-Grip Bench Press", muscle: "Triceps" },
  // Legs
  { name: "Squat", muscle: "Legs" },
  { name: "Front Squat", muscle: "Legs" },
  { name: "Leg Press", muscle: "Legs" },
  { name: "Romanian Deadlift", muscle: "Legs" },
  { name: "Leg Curl", muscle: "Legs" },
  { name: "Leg Extension", muscle: "Legs" },
  { name: "Lunges", muscle: "Legs" },
  { name: "Bulgarian Split Squat", muscle: "Legs" },
  { name: "Hip Thrust", muscle: "Glutes" },
  { name: "Glute Bridge", muscle: "Glutes" },
  { name: "Calf Raise", muscle: "Calves" },
  // Core
  { name: "Plank", muscle: "Core" },
  { name: "Crunch", muscle: "Core" },
  { name: "Ab Wheel Rollout", muscle: "Core" },
  { name: "Hanging Leg Raise", muscle: "Core" },
  { name: "Cable Crunch", muscle: "Core" },
  // Cardio
  { name: "Treadmill Run", muscle: "Cardio" },
  { name: "Rowing Machine", muscle: "Cardio" },
  { name: "Stationary Bike", muscle: "Cardio" },
  { name: "Jump Rope", muscle: "Cardio" },
];

export function searchExercises(query: string): ExerciseTemplate[] {
  if (!query.trim()) return EXERCISE_LIBRARY;
  const q = query.toLowerCase();
  return EXERCISE_LIBRARY.filter(
    (e) => e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q)
  );
}
