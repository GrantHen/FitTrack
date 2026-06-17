// GET /api/food/search?q={query}&page={1}
//
// Merges results from two sources:
//  1. USDA FoodData Central — comprehensive US nutrition database
//     API key: set USDA_API_KEY in .env. Free key at https://fdc.nal.usda.gov/api-key-signup.html
//  2. Open Food Facts — crowdsourced global product database (no API key needed)
//
// Both run in parallel; results are deduplicated by name+brand.
//
// USDA Nutrient IDs used:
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

// ── Open Food Facts fetcher ──────────────────────────────────────────────────

async function fetchOFF(q: string): Promise<FoodResult[]> {
  try {
    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", q);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "15");
    url.searchParams.set("fields", "product_name,brands,nutriments,serving_size,serving_quantity");

    const res = await fetch(url.toString(), {
      next: { revalidate: 3600 },
      headers: { "User-Agent": "FitTrack/1.0 (personal nutrition app)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];

    const data = await res.json();
    const products: FoodResult[] = [];

    for (const p of data.products ?? []) {
      const n = p.nutriments ?? {};
      const name = p.product_name?.trim();
      if (!name) continue;

      // OFF stores values per 100g with _100g suffix
      const per100g = {
        calories: Math.round(n["energy-kcal_100g"] ?? (n["energy_100g"] != null ? n["energy_100g"] / 4.184 : 0)),
        protein:  Math.round((n["proteins_100g"] ?? 0) * 10) / 10,
        carbs:    Math.round((n["carbohydrates_100g"] ?? 0) * 10) / 10,
        fat:      Math.round((n["fat_100g"] ?? 0) * 10) / 10,
        fiber:    Math.round((n["fiber_100g"] ?? 0) * 10) / 10,
        sugar:    Math.round((n["sugars_100g"] ?? 0) * 10) / 10,
      };

      // Skip entries with no useful nutrition data
      if (per100g.calories === 0 && per100g.protein === 0 && per100g.carbs === 0) continue;

      let servingG: number | undefined;
      let servingLabel: string | undefined;
      if (p.serving_quantity && Number(p.serving_quantity) > 0) {
        servingG = Math.round(Number(p.serving_quantity));
        servingLabel = p.serving_size ? `1 serving (${p.serving_size})` : `1 serving (${servingG}g)`;
      }

      products.push({
        fdcId: 0, // OFF has no fdcId — use 0 as sentinel
        name,
        brand: p.brands?.split(",")[0]?.trim() || undefined,
        per100g,
        servingG,
        servingLabel,
        dataType: "OpenFoodFacts",
      });
    }
    return products;
  } catch {
    return [];
  }
}

// ── USDA fetcher ─────────────────────────────────────────────────────────────

async function fetchUSDA(q: string, page: number): Promise<{ results: FoodResult[]; totalHits: number }> {
  const apiKey = process.env.USDA_API_KEY ?? "DEMO_KEY";
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("query", q);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("pageSize", "15");
  url.searchParams.set("pageNumber", String(page));
  url.searchParams.set("dataType", "Branded,SR Legacy,Foundation");

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { results: [], totalHits: 0 };

    const data = await res.json();
    const results: FoodResult[] = (data.foods ?? []).map((f: any) => {
      const nuts = f.foodNutrients ?? [];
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
        fdcId: f.fdcId,
        name: f.description ?? "Unknown",
        brand: f.brandOwner ?? f.brandName ?? undefined,
        per100g, servingG, servingLabel,
        dataType: f.dataType,
      } satisfies FoodResult;
    });

    return { results, totalHits: data.totalHits ?? results.length };
  } catch {
    return { results: [], totalHits: 0 };
  }
}

// ── Main handler ──────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  await requireUserId();

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));

  if (!q) return Response.json({ error: "q is required" }, { status: 400 });

  // Fetch both sources in parallel
  const [usda, off] = await Promise.all([
    fetchUSDA(q, page),
    page === 1 ? fetchOFF(q) : Promise.resolve([]), // OFF doesn't paginate well, only fetch on page 1
  ]);

  // Merge: USDA first (more reliable nutrition data), then OFF entries not already covered
  const seen = new Set<string>();
  const merged: FoodResult[] = [];

  for (const r of usda.results) {
    const key = `${r.name.toLowerCase()}|${(r.brand ?? "").toLowerCase()}`;
    if (!seen.has(key)) { seen.add(key); merged.push({ ...r, source: "USDA" } as any); }
  }
  for (const r of off) {
    const key = `${r.name.toLowerCase()}|${(r.brand ?? "").toLowerCase()}`;
    if (!seen.has(key)) { seen.add(key); merged.push({ ...r, source: "OFF" } as any); }
  }

  return Response.json({
    results: merged,
    totalHits: usda.totalHits + off.length,
    page,
  });
}
