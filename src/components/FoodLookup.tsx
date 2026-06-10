"use client";
// FoodLookup — three-mode food entry sheet:
//   "choose"  → pick Scan / Search / Manual
//   "scan"    → live barcode camera (BarcodeDetector API) with file-input fallback
//   "search"  → USDA text search
//   "confirm" → quantity picker + scaled nutrition preview → log
//   "manual"  → original free-form entry form
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Sheet } from "@/components/ui";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Per100g {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

interface FoundFood {
  name: string;
  brand?: string;
  per100g: Per100g;
  servingG?: number;
  servingLabel?: string;
  imageUrl?: string;
}

type Mode = "choose" | "scan" | "search" | "confirm" | "manual";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function scale(n: number, grams: number) {
  return Math.round((n * grams) / 100 * 10) / 10;
}

// ─── Main component ───────────────────────────────────────────────────────────

export function FoodLookup({
  open,
  date,
  onClose,
  onSaved,
}: {
  open: boolean;
  date: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mode, setMode] = useState<Mode>("choose");
  const [found, setFound] = useState<FoundFood | null>(null);

  useEffect(() => {
    if (open) { setMode("choose"); setFound(null); }
  }, [open]);

  function handleFound(food: FoundFood) {
    setFound(food);
    setMode("confirm");
  }

  function back() {
    setMode("choose");
    setFound(null);
  }

  const title =
    mode === "scan"    ? "Scan barcode"    :
    mode === "search"  ? "Search food"     :
    mode === "confirm" ? found?.name ?? "Confirm" :
    mode === "manual"  ? "Add food manually" :
    "Add food";

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {mode === "choose" && <ChooseMode onPick={setMode} />}
      {mode === "scan"   && <BarcodeMode onFound={handleFound} onBack={back} />}
      {mode === "search" && <SearchMode  onFound={handleFound} onBack={back} />}
      {mode === "confirm" && found && (
        <ConfirmMode food={found} date={date} onSaved={onSaved} onBack={back} />
      )}
      {mode === "manual" && (
        <ManualMode date={date} onSaved={onSaved} onBack={back} />
      )}
    </Sheet>
  );
}

// ─── Choose mode ──────────────────────────────────────────────────────────────

function ChooseMode({ onPick }: { onPick: (m: Mode) => void }) {
  return (
    <div className="space-y-3">
      <button
        className="flex w-full items-center gap-4 rounded-2xl border border-surface-2 bg-surface-2 px-4 py-4 text-left transition-colors active:bg-surface"
        onClick={() => onPick("scan")}
      >
        <span className="text-3xl">📷</span>
        <div>
          <div className="font-semibold">Scan barcode</div>
          <div className="text-xs text-muted">Point your camera at any food barcode — powered by Open Food Facts</div>
        </div>
      </button>
      <button
        className="flex w-full items-center gap-4 rounded-2xl border border-surface-2 bg-surface-2 px-4 py-4 text-left transition-colors active:bg-surface"
        onClick={() => onPick("search")}
      >
        <span className="text-3xl">🔍</span>
        <div>
          <div className="font-semibold">Search food</div>
          <div className="text-xs text-muted">Search millions of foods — powered by USDA FoodData Central</div>
        </div>
      </button>
      <button
        className="flex w-full items-center gap-4 rounded-2xl border border-surface-2 bg-surface-2 px-4 py-4 text-left transition-colors active:bg-surface"
        onClick={() => onPick("manual")}
      >
        <span className="text-3xl">✏️</span>
        <div>
          <div className="font-semibold">Manual entry</div>
          <div className="text-xs text-muted">Enter nutrition facts yourself — for custom meals or recipes</div>
        </div>
      </button>
    </div>
  );
}

// ─── Barcode mode ─────────────────────────────────────────────────────────────

function BarcodeMode({
  onFound,
  onBack,
}: {
  onFound: (f: FoundFood) => void;
  onBack: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const detectorRef = useRef<any>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "loading" | "error">("starting");
  const [error, setError] = useState("");
  const [hasBarcodeDetector, setHasBarcodeDetector] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const supported = "BarcodeDetector" in window;
    setHasBarcodeDetector(supported);

    if (!supported) {
      setStatus("error");
      setError(""); // use file input fallback
      return;
    }

    startCamera();
    return () => stopCamera();
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // @ts-ignore
      const bd = new window.BarcodeDetector({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"],
      });
      detectorRef.current = bd;
      setStatus("scanning");
      scanLoop(bd);
    } catch (e: any) {
      setStatus("error");
      setError(e.message?.includes("Permission") ? "Camera permission denied. Use file upload instead." : "Camera unavailable.");
    }
  }

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }

  async function scanLoop(bd: any) {
    if (!videoRef.current || videoRef.current.readyState < 2) {
      rafRef.current = requestAnimationFrame(() => scanLoop(bd));
      return;
    }
    try {
      const barcodes = await bd.detect(videoRef.current);
      if (barcodes.length > 0) {
        stopCamera();
        await lookupBarcode(barcodes[0].rawValue);
        return;
      }
    } catch { /* ignore per-frame errors */ }
    rafRef.current = requestAnimationFrame(() => scanLoop(bd));
  }

  async function lookupBarcode(code: string) {
    setStatus("loading");
    try {
      const food = await api.get<FoundFood>(`/api/food/barcode/${code}`);
      onFound(food);
    } catch (e: any) {
      setStatus("error");
      setError(e.message ?? "Product not found. Try a different barcode.");
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // If BarcodeDetector is available, use it on the image
    if ("BarcodeDetector" in window) {
      setStatus("loading");
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await new Promise((r) => (img.onload = r));
      try {
        // @ts-ignore
        const bd = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
        const codes = await bd.detect(img);
        if (codes.length > 0) { await lookupBarcode(codes[0].rawValue); return; }
        setStatus("error");
        setError("No barcode found in photo. Try again with better lighting.");
      } catch {
        setStatus("error");
        setError("Could not read barcode from photo.");
      }
    }
  }

  return (
    <div className="space-y-4">
      {hasBarcodeDetector && status !== "error" ? (
        <>
          <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: "4/3" }}>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            {/* Scan frame overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-40 w-64 rounded-xl border-2 border-brand opacity-80" />
            </div>
            {status === "loading" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <p className="text-sm font-semibold text-white">Looking up product…</p>
              </div>
            )}
          </div>
          <p className="text-center text-sm text-muted">
            {status === "scanning" ? "Point at a barcode to scan automatically" : "Starting camera…"}
          </p>
        </>
      ) : (
        // Fallback: file input
        <div className="space-y-3">
          <div
            className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-surface-2 py-10 cursor-pointer"
            onClick={() => fileRef.current?.click()}
          >
            <span className="text-4xl">📷</span>
            <p className="text-sm font-medium">Tap to take a photo of the barcode</p>
            <p className="text-xs text-muted">Or upload an existing photo</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFile}
          />
          {error && <p className="text-sm text-[rgb(var(--bad))]">{error}</p>}
        </div>
      )}

      {error && hasBarcodeDetector && (
        <p className="text-sm text-[rgb(var(--bad))]">{error}</p>
      )}

      <button className="btn-ghost w-full" onClick={onBack}>← Back</button>
    </div>
  );
}

// ─── Search mode ──────────────────────────────────────────────────────────────

interface SearchResult {
  fdcId: number;
  name: string;
  brand?: string;
  per100g: Per100g;
  servingG?: number;
  servingLabel?: string;
  dataType: string;
}

function SearchMode({
  onFound,
  onBack,
}: {
  onFound: (f: FoundFood) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  async function search(q: string) {
    if (!q.trim()) { setResults([]); setSearched(false); return; }
    setLoading(true);
    try {
      const data = await api.get<{ results: SearchResult[] }>(`/api/food/search?q=${encodeURIComponent(q)}`);
      setResults(data.results);
      setSearched(true);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }

  function onChange(v: string) {
    setQuery(v);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(v), 500);
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <input
          className="field pr-10"
          placeholder="Search for a food…"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          autoFocus
        />
        {loading && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted animate-pulse">…</span>
        )}
      </div>

      {searched && results.length === 0 && !loading && (
        <p className="text-center text-sm text-muted py-4">No results found. Try different words.</p>
      )}

      <div className="space-y-1 max-h-96 overflow-y-auto">
        {results.map((r) => (
          <button
            key={r.fdcId}
            onClick={() => onFound({ name: r.name, brand: r.brand, per100g: r.per100g, servingG: r.servingG, servingLabel: r.servingLabel })}
            className="flex w-full flex-col items-start rounded-xl border border-surface-2 bg-surface-2 px-3 py-2.5 text-left transition-colors active:bg-surface"
          >
            <span className="font-medium leading-snug">{r.name}</span>
            <div className="mt-0.5 flex gap-3 text-xs text-muted">
              {r.brand && <span>{r.brand}</span>}
              <span>{r.per100g.calories} kcal · P{r.per100g.protein}g C{r.per100g.carbs}g F{r.per100g.fat}g / 100g</span>
            </div>
          </button>
        ))}
      </div>

      <button className="btn-ghost w-full" onClick={onBack}>← Back</button>
    </div>
  );
}

// ─── Confirm (quantity) mode ──────────────────────────────────────────────────

function ConfirmMode({
  food,
  date,
  onSaved,
  onBack,
}: {
  food: FoundFood;
  date: string;
  onSaved: () => void;
  onBack: () => void;
}) {
  // Toggle: "grams" or "serving" (if serving data available)
  const [unit, setUnit] = useState<"grams" | "serving">(food.servingG ? "serving" : "grams");
  const [qty, setQty] = useState(unit === "serving" ? "1" : "100");
  const [busy, setBusy] = useState(false);

  const grams = unit === "serving"
    ? (Number(qty) || 0) * (food.servingG ?? 100)
    : Number(qty) || 0;

  const scaled = {
    calories: scale(food.per100g.calories, grams),
    protein:  scale(food.per100g.protein,  grams),
    carbs:    scale(food.per100g.carbs,    grams),
    fat:      scale(food.per100g.fat,      grams),
    fiber:    scale(food.per100g.fiber,    grams),
    sugar:    scale(food.per100g.sugar,    grams),
  };

  function switchUnit(u: "grams" | "serving") {
    setUnit(u);
    setQty(u === "serving" ? "1" : String(food.servingG ?? 100));
  }

  async function log() {
    if (grams <= 0) return;
    setBusy(true);
    try {
      await api.post("/api/food", {
        date,
        name:         food.name,
        calories:     scaled.calories,
        protein:      scaled.protein,
        carbs:        scaled.carbs,
        fat:          scaled.fat,
        fiber:        scaled.fiber,
        addedSugar:   scaled.sugar,
        servingNotes: unit === "serving"
          ? `${qty} × ${food.servingLabel ?? food.servingG + "g"}`
          : `${grams}g`,
      });
      onSaved();
    } catch { /* ignore */ } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Food header */}
      <div className="flex items-start gap-3">
        {food.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={food.imageUrl} alt={food.name} className="h-16 w-16 rounded-xl object-cover shrink-0" />
        )}
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{food.name}</p>
          {food.brand && <p className="text-sm text-muted">{food.brand}</p>}
          <p className="text-xs text-muted mt-0.5">{food.per100g.calories} kcal per 100g</p>
        </div>
      </div>

      {/* Unit toggle */}
      {food.servingG && (
        <div className="flex rounded-xl overflow-hidden border border-surface-2">
          {(["serving", "grams"] as const).map((u) => (
            <button
              key={u}
              onClick={() => switchUnit(u)}
              className={`flex-1 py-2 text-sm font-medium transition-colors ${
                unit === u ? "bg-brand text-black" : "bg-surface-2 text-muted"
              }`}
            >
              {u === "serving" ? "Servings" : "Grams"}
            </button>
          ))}
        </div>
      )}

      {/* Quantity input */}
      <div>
        <label className="label">
          {unit === "serving"
            ? `Servings (1 serving = ${food.servingG}g)`
            : "Amount in grams"}
        </label>
        <input
          className="field text-center text-xl font-bold"
          type="number"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          min="0"
        />
        {unit === "serving" && food.servingLabel && (
          <p className="mt-1 text-center text-xs text-muted">{food.servingLabel}</p>
        )}
      </div>

      {/* Scaled nutrition preview */}
      <div className="rounded-xl bg-surface-2 px-4 py-3">
        <p className="mb-2 text-xs font-semibold text-muted uppercase tracking-wide">
          Nutrition for {unit === "serving" ? `${qty} serving${Number(qty) !== 1 ? "s" : ""}` : `${grams}g`}
        </p>
        <div className="grid grid-cols-3 gap-y-2 text-center text-sm">
          <NutStat label="Calories" val={`${scaled.calories}`} unit="kcal" highlight />
          <NutStat label="Protein"  val={`${scaled.protein}`}  unit="g" />
          <NutStat label="Carbs"    val={`${scaled.carbs}`}    unit="g" />
          <NutStat label="Fat"      val={`${scaled.fat}`}      unit="g" />
          <NutStat label="Fiber"    val={`${scaled.fiber}`}    unit="g" />
          <NutStat label="Sugar"    val={`${scaled.sugar}`}    unit="g" />
        </div>
      </div>

      <button className="btn-primary w-full" disabled={busy || grams <= 0} onClick={log}>
        {busy ? "Logging…" : "Log food"}
      </button>
      <button className="btn-ghost w-full" onClick={onBack}>← Back</button>
    </div>
  );
}

function NutStat({ label, val, unit, highlight }: { label: string; val: string; unit: string; highlight?: boolean }) {
  return (
    <div>
      <div className={`font-bold ${highlight ? "text-brand text-lg" : "text-base"}`}>{val}</div>
      <div className="text-[10px] text-muted">{label} {unit}</div>
    </div>
  );
}

// ─── Manual mode (original form) ─────────────────────────────────────────────

const emptyFood = { name: "", calories: "", protein: "", carbs: "", fat: "", addedSugar: "", fiber: "", servingNotes: "" };
type FoodKey = keyof typeof emptyFood;

function ManualMode({
  date,
  onSaved,
  onBack,
}: {
  date: string;
  onSaved: () => void;
  onBack: () => void;
}) {
  const [form, setForm] = useState({ ...emptyFood });
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      await api.post("/api/food", {
        ...form,
        date,
        calories:   Number(form.calories)   || 0,
        protein:    Number(form.protein)    || 0,
        carbs:      Number(form.carbs)      || 0,
        fat:        Number(form.fat)        || 0,
        addedSugar: Number(form.addedSugar) || 0,
        fiber:      Number(form.fiber)      || 0,
      });
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="label">Food name</label>
        <input
          className="field"
          placeholder="e.g. Chicken & rice"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(["calories", "protein", "carbs", "fat", "addedSugar", "fiber"] as FoodKey[]).map((k) => (
          <div key={k}>
            <label className="label capitalize">{k === "addedSugar" ? "Added sugar" : k}</label>
            <input
              className="field"
              type="number"
              inputMode="decimal"
              placeholder="0"
              value={form[k]}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <div>
        <label className="label">Serving notes (optional)</label>
        <input
          className="field"
          placeholder="e.g. 1 large bowl"
          value={form.servingNotes}
          onChange={(e) => setForm({ ...form, servingNotes: e.target.value })}
        />
      </div>
      <button className="btn-primary w-full" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Add food"}
      </button>
      <button className="btn-ghost w-full" onClick={onBack}>← Back</button>
    </div>
  );
}
