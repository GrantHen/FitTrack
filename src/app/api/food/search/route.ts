// Proxy to USDA FoodData Central.
// GET /api/food/search?q={query}&page={1}
//
// API key: set USDA_API_KEY in .env / .env.production.
// Free key: https://fdc.nal.usda.gov/api-key-signup.html
// Falls back to DEMO_KEY (30 req/hour per IP — fine for personal use).
//
// Nutrient IDs used:
//   1008 Energy (kcal)   1003 Protein (g)   1004 Fat (g)
//   1005 Carbs (g)       1079 Fiber (g)      2000 Total Sugars (g)

import { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";

interface FoodResult {
  fdcId: number;
  name: string;
  brand?: string;
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
  };
  servingG?: number;
  servingLabel?: string;
  dataType: string;
}

const NUTRIENT_IDS = {
  calories: [1008],
  protein:  [1003],
  fat:      [1004],
  carbs:    [1005],
  fiber:    [1079],
  sugar:    [2000, 1063],
};

function getNutrient(nutrients: any[], ids: number[]): number {
  for (const id of ids) {
    const n = nutrients.find((n: any) => n.nutrientId === id);
    if (n?.value != null) return Math.round(n.value * 10) / 10;
  }
  return 0;
}

export async function GET(req: NextRequest) {
  await requireUserId();

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));

  if (!q) return Response.json({ error: "q is required" }, { status: 400 });

  const apiKey = process.env.USDA_API_KEY ?? "DEMO_KEY";
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("query", q);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("pageSize", "10");
  url.searchParams.set("pageNumber", String(page));
  // Branded first (packaged foods), then SR Legacy (USDA reference foods)
  url.searchParams.set("dataType", "Branded,SR Legacy,Foundation");

  let res: Response;
  try {
    res = await fetch(url.toString(), { next: { revalidate: 3600 } });
  } catch {
    return Response.json({ error: "Could not reach USDA" }, { status: 502 });
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error("[USDA search] error", res.status, text);
    return Response.json({ error: "USDA error" }, { status: 502 });
  }

  const data = await res.json();
  const results: FoodResult[] = (data.foods ?? []).map((f: any) => {
    const nuts = f.foodNutrients ?? [];

    // Some USDA foods have per-100g, others have per-serving
    // The API returns values per 100g for Foundation/SR Legacy and per-serving for Branded
    // We normalize everything to per 100g.
    const isPerServing = f.dataType === "Branded" && f.servingSize && f.servingSize !== 100;
    const factor = isPerServing ? (100 / (f.servingSize || 100)) : 1;

    const per100g = {
      calories: Math.round(getNutrient(nuts, NUTRIENT_IDS.calories) * factor),
      protein:  Math.round(getNutrient(nuts, NUTRIENT_IDS.protein) * factor * 10) / 10,
      carbs:    Math.round(getNutrient(nuts, NUTRIENT_IDS.carbs) * factor * 10) / 10,
      fat:      Math.round(getNutrient(nuts, NUTRIENT_IDS.fat) * factor * 10) / 10,
      fiber:    Math.round(getNutrient(nuts, NUTRIENT_IDS.fiber) * factor * 10) / 10,
      sugar:    Math.round(getNutrient(nuts, NUTRIENT_IDS.sugar) * factor * 10) / 10,
    };

    let servingG: number | undefined;
    let servingLabel: string | undefined;
    if (f.servingSize && f.servingSize > 0) {
      servingG = Math.round(f.servingSize);
      servingLabel = f.servingSizeUnit
        ? `1 serving (${f.servingSize}${f.servingSizeUnit})`
        : `1 serving (${f.servingSize}g)`;
    }

    return {
      fdcId:        f.fdcId,
      name:         f.description ?? "Unknown",
      brand:        f.brandOwner ?? f.brandName ?? undefined,
      per100g,
      servingG,
      servingLabel,
      dataType:     f.dataType,
    } satisfies FoodResult;
  });

  return Response.json({
    results,
    totalHits: data.totalHits ?? results.length,
    page,
  });
}
