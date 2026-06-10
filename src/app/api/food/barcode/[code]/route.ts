// Proxy to Open Food Facts — no API key required.
// GET /api/food/barcode/{barcode}
// Returns normalized nutrition per 100g + per-serving if available.

import { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";

interface NormalizedFood {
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
  servingG?: number;      // grams per serving, if product provides it
  servingLabel?: string;  // e.g. "1 serving (28g)"
  imageUrl?: string;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  await requireUserId();
  const { code } = await params;

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=product_name,brands,nutriments,serving_size,serving_quantity,image_front_small_url`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": "FitTrack/1.0 (nutrition tracker)" },
      next: { revalidate: 86400 }, // cache 24 h
    });
  } catch {
    return Response.json({ error: "Could not reach Open Food Facts" }, { status: 502 });
  }

  if (!res.ok) {
    return Response.json({ error: "Open Food Facts error" }, { status: 502 });
  }

  const data = await res.json();

  if (data.status === 0 || !data.product) {
    return Response.json({ error: "Product not found" }, { status: 404 });
  }

  const p = data.product;
  const n = p.nutriments ?? {};

  const per100g = {
    calories: Math.round(n["energy-kcal_100g"] ?? n["energy_100g"] ?? 0),
    protein:  round1(n["proteins_100g"] ?? 0),
    carbs:    round1(n["carbohydrates_100g"] ?? 0),
    fat:      round1(n["fat_100g"] ?? 0),
    fiber:    round1(n["fiber_100g"] ?? 0),
    sugar:    round1(n["sugars_100g"] ?? 0),
  };

  // Serving size — OFF stores it in serving_quantity (grams) or serving_size (text like "28g")
  let servingG: number | undefined;
  let servingLabel: string | undefined;

  if (p.serving_quantity && Number(p.serving_quantity) > 0) {
    servingG = Number(p.serving_quantity);
    servingLabel = p.serving_size ? `1 serving (${p.serving_size})` : `1 serving (${servingG}g)`;
  } else if (p.serving_size) {
    // Try to extract grams from strings like "28 g" or "1 oz (28g)"
    const match = p.serving_size.match(/(\d+(?:\.\d+)?)\s*g/i);
    if (match) {
      servingG = Number(match[1]);
      servingLabel = `1 serving (${p.serving_size})`;
    }
  }

  const food: NormalizedFood = {
    name:     p.product_name ?? "Unknown product",
    brand:    p.brands?.split(",")[0]?.trim(),
    per100g,
    servingG,
    servingLabel,
    imageUrl: p.image_front_small_url ?? undefined,
  };

  return Response.json(food);
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
