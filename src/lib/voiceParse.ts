// Pure regex-based parser — no AI required.
// Converts spoken sentences into structured food/workout data.

export interface ParsedFood {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  addedSugar: number;
  servingNotes: string;
}

export interface ParsedWorkout {
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
  unit: "lb" | "kg";
}

const WORD_NUMS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

function toNum(s: string): number {
  const n = parseFloat(s);
  if (!isNaN(n)) return n;
  return WORD_NUMS[s.toLowerCase()] ?? 0;
}

function extractNum(text: string, ...patterns: RegExp[]): number {
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return toNum(m[1]);
  }
  return 0;
}

// ─── Food parser ─────────────────────────────────────────────────────────────

export function parseFood(raw: string): Partial<ParsedFood> | null {
  const t = raw.trim();

  // Extract food name — everything after trigger word up to a meal ref or numbers
  let name = "";
  const nameMatch = t.match(
    /(?:i\s+)?(?:ate|had|consumed|logged|eaten|eat|have)\s+(.+?)(?:\s+(?:for\s+(?:breakfast|lunch|dinner|snack|a\s+snack)|and\s+it\s+was|with\s+\d|,\s*\d)|\s+\d|$)/i
  );
  if (nameMatch) {
    name = nameMatch[1]
      .replace(/\s+(?:for|at)\s+(?:breakfast|lunch|dinner|snack|morning|evening|night)$/i, "")
      .replace(/\s+and\s+it\s+was.*$/i, "")
      .trim();
  } else {
    // Fallback: grab leading text before any number
    const fallback = t.match(/^([a-z][a-z\s,&'-]+?)(?=\s+\d|\s+was\s+|\s+with\s+\d|$)/i);
    if (fallback) name = fallback[1].trim();
  }

  // Macros
  const calories = extractNum(t,
    /(\d+(?:\.\d+)?)\s*(?:cal(?:ories?)?|kcal)/i,
  );
  const protein = extractNum(t,
    /(\d+(?:\.\d+)?)\s*g(?:rams?)?\s+(?:of\s+)?(?:protein|prot)\b/i,
    /(?:protein|prot)\s+(?:of\s+)?(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*(?:protein|prot)\b/i,
  );
  const carbs = extractNum(t,
    /(\d+(?:\.\d+)?)\s*g(?:rams?)?\s+(?:of\s+)?carb(?:s|ohydrates?)?\b/i,
    /carb(?:s|ohydrates?)?\s+(?:of\s+)?(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*carb(?:s|ohydrates?)?\b/i,
  );
  const fat = extractNum(t,
    /(\d+(?:\.\d+)?)\s*g(?:rams?)?\s+(?:of\s+)?fat\b/i,
    /fat\s+(?:of\s+)?(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*fat\b/i,
  );
  const fiber = extractNum(t,
    /(\d+(?:\.\d+)?)\s*g(?:rams?)?\s+(?:of\s+)?fiber\b/i,
    /(\d+(?:\.\d+)?)\s*fiber\b/i,
  );
  const addedSugar = extractNum(t,
    /(\d+(?:\.\d+)?)\s*g(?:rams?)?\s+(?:of\s+)?(?:added\s+)?sugar\b/i,
    /(\d+(?:\.\d+)?)\s*sugar\b/i,
  );

  if (!name && !calories && !protein && !carbs && !fat) return null;

  // Title-case the name
  name = name.replace(/\b\w/g, (c) => c.toUpperCase());

  return { name, calories, protein, carbs, fat, fiber, addedSugar, servingNotes: "" };
}

// ─── Workout parser ───────────────────────────────────────────────────────────

export function parseWorkout(raw: string): Partial<ParsedWorkout> | null {
  const t = raw.trim();

  // Sets
  const WORD_PAT = Object.keys(WORD_NUMS).join("|");
  const setsMatch = t.match(new RegExp(`(\\d+|${WORD_PAT})\\s+sets?`, "i"));
  const sets = setsMatch ? toNum(setsMatch[1]) : 0;

  // Reps
  const repsMatch =
    t.match(/(?:for\s+|x\s*)?(\d+)\s*(?:reps?|repetitions?)\b/i) ||
    t.match(/x\s*(\d+)\b/i);
  const reps = repsMatch ? parseInt(repsMatch[1]) : 0;

  // Unit
  const unit: "lb" | "kg" = /\b(?:kg|kilos?|kilograms?)\b/i.test(t) ? "kg" : "lb";

  // Weight — prefer explicit unit annotation, fall back to "of N" / "at N"
  const weight = extractNum(t,
    /(\d+(?:\.\d+)?)\s*(?:lbs?|pounds?|kg|kilos?)/i,
    /(?:of|@|at)\s+(\d+(?:\.\d+)?)/i,
  );

  // Exercise name — after "for / doing / on" near end, or before leading numbers
  let exercise = "";
  const forMatch = t.match(
    /\b(?:for|doing|on|of)\s+([a-z][a-z\s]+?)(?:\s+\d|\s+with\s|\s+using\s|$)/i
  );
  if (forMatch) {
    exercise = forMatch[1].trim();
  } else {
    const startMatch = t.match(
      /^(?:i\s+did\s+|did\s+|doing\s+|i\s+do\s+)?([a-z][a-z\s]+?)\s+(?:\d+\s+sets?|\d+x|\d+\s+reps?)/i
    );
    if (startMatch) exercise = startMatch[1].trim();
  }

  // Clean up noise words
  exercise = exercise
    .replace(/^(?:i\s+did\s+|did\s+|i\s+do\s+|done\s+|the\s+)/i, "")
    .replace(/\s+(?:with|using|on\s+the|exercise)$/i, "")
    .trim();

  // Title-case
  exercise = exercise.replace(/\b\w/g, (c) => c.toUpperCase());

  if (!exercise && !sets && !weight) return null;

  return { exercise, sets, reps, weight, unit };
}
