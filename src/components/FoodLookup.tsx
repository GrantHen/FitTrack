"use client";
// FoodLookup — inline food-add panel.
// Scan uses native BarcodeDetector on Chrome/Android, @zxing/browser on Safari/iOS.

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";


// ─── Types ─────────────────────────────────────────────────────────────────

export interface Per100g {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

export interface FoundFood {
  name: string;
  brand?: string;
  per100g: Per100g;
  servingG?: number;
  servingLabel?: string;
  imageUrl?: string;
}

export type FoodAddMode = "scan" | "search" | "manual" | null;

// ─── Root dispatcher ────────────────────────────────────────────────────────

export function FoodLookup({
  mode,
  date,
  onFound,
  onSaved,
  onCancel,
}: {
  mode: FoodAddMode;
  date: string;
  onFound: (food: FoundFood) => void;
  onSaved: () => void;   // called after manual entry saves
  onCancel: () => void;
}) {
  if (mode === "scan")   return <BarcodeMode onFound={onFound} onCancel={onCancel} />;
  if (mode === "search") return <SearchMode  onFound={onFound} onCancel={onCancel} />;
  if (mode === "manual") return <ManualMode  date={date} onSaved={onSaved} onCancel={onCancel} />;
  return null;
}

// ─── Barcode (live scan) ────────────────────────────────────────────────────
// Strategy:
//   1. Native BarcodeDetector (Chrome / Android) — fast, no library needed.
//   2. @zxing/browser BrowserMultiFormatReader (Safari / iOS / Firefox) —
//      pure-JS ZXing decodes canvas frames from the camera stream.
// Both paths share the same video element and lookup() function.

function BarcodeMode({
  onFound,
  onCancel,
}: {
  onFound: (f: FoundFood) => void;
  onCancel: () => void;
}) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  // ZXing reader ref — used to stop scanning when done
  const zxingStopRef = useRef<(() => void) | null>(null);
  // Native path cleanup
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef    = useRef<number>(0);
  const doneRef   = useRef(false);

  const [status, setStatus] = useState<"starting" | "scanning" | "found" | "error">("starting");
  const [error,  setError]  = useState("");

  useEffect(() => {
    startScanner();
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startScanner() {
    // Camera requires a secure context (HTTPS). navigator.mediaDevices is
    // undefined on plain HTTP — even on home-screen PWAs.
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError(
        "Camera requires HTTPS. The app is currently running over HTTP — ask your admin to enable SSL, then try again."
      );
      return;
    }

    const useNative = "BarcodeDetector" in window;
    try {
      if (useNative) {
        await startNative();
      } else {
        await startZXing();
      }
    } catch (e: any) {
      setStatus("error");
      if (e?.name === "NotAllowedError") {
        setError("Camera permission denied. Go to Settings > Safari > Camera and allow access.");
      } else {
        setError("Could not open camera: " + (e?.message ?? "unknown error"));
      }
    }
  }

  // ── Native BarcodeDetector (Chrome/Android) ──────────────────────────────
  async function startNative() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    streamRef.current = stream;
    const vid = videoRef.current!;
    vid.srcObject = stream;
    await vid.play();
    setStatus("scanning");

    // @ts-ignore
    const detector = new window.BarcodeDetector({
      formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39"],
    });

    function loop() {
      if (doneRef.current) return;
      if (vid.readyState < 2) { rafRef.current = requestAnimationFrame(loop); return; }
      detector.detect(vid).then((codes: any[]) => {
        if (codes.length && !doneRef.current) {
          doneRef.current = true;
          stopAll();
          setStatus("found");
          lookup(codes[0].rawValue);
        } else {
          rafRef.current = requestAnimationFrame(loop);
        }
      }).catch(() => { rafRef.current = requestAnimationFrame(loop); });
    }
    loop();
  }

  // ── ZXing (Safari / iOS / Firefox) ──────────────────────────────────────
  async function startZXing() {
    // Dynamic import — keeps the 200 kB bundle out of the initial load
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    const { DecodeHintType }           = await import("@zxing/library");

    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);

    const reader = new BrowserMultiFormatReader(hints);

    setStatus("scanning");

    // decodeFromVideoDevice returns IScannerControls with a stop() method.
    const controls = await reader.decodeFromVideoDevice(
      undefined,
      videoRef.current!,
      (result, err) => {
        if (result && !doneRef.current) {
          doneRef.current = true;
          stopAll();
          setStatus("found");
          lookup(result.getText());
        }
        // err fires every frame with no barcode — normal, ignore
      }
    );
    zxingStopRef.current = () => controls.stop();
  }

  function stopAll() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    zxingStopRef.current?.();
  }

  async function lookup(code: string) {
    try {
      const food = await api.get<FoundFood>(`/api/food/barcode/${code}`);
      onFound(food);
    } catch (e: any) {
      doneRef.current = false;
      setStatus("error");
      setError(
        e?.status === 404
          ? "Product not found. Try searching by name instead."
          : "Could not look up product — check your connection."
      );
    }
  }

  return (
    <div className="space-y-3">
      {status !== "error" && (
        <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: "4/3" }}>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full object-cover"
          />
          {/* Viewfinder cutout */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="rounded-xl border-2 border-brand"
              style={{ width: "72%", height: "28%", boxShadow: "0 0 0 9999px rgba(0,0,0,0.5)" }}
            />
          </div>
          {/* Status chip */}
          <div className="absolute bottom-3 left-0 right-0 flex justify-center">
            <span className="rounded-full bg-black/60 px-4 py-1.5 text-xs font-semibold text-white">
              {status === "starting" && "Starting camera…"}
              {status === "scanning" && "Hold barcode inside the frame"}
              {status === "found"    && "Barcode detected — looking up…"}
            </span>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="rounded-2xl bg-surface-2 px-4 py-5 text-center space-y-2">
          <p className="text-sm font-medium">📷 Camera unavailable</p>
          <p className="text-xs text-muted">{error}</p>
          <button className="btn-ghost mt-1" onClick={startScanner}>Try again</button>
        </div>
      )}

      <button className="btn-ghost w-full" onClick={() => { stopAll(); onCancel(); }}>
        Cancel
      </button>
    </div>
  );
}

// ─── Search (USDA) ──────────────────────────────────────────────────────────

interface SearchResult {
  fdcId: number;
  name: string;
  brand?: string;
  per100g: Per100g;
  servingG?: number;
  servingLabel?: string;
}

function SearchMode({
  onFound,
  onCancel,
}: {
  onFound: (f: FoundFood) => void;
  onCancel: () => void;
}) {
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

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
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(v), 500);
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

      {searched && !loading && results.length === 0 && (
        <p className="text-center text-sm text-muted py-2">No results. Try different words.</p>
      )}

      <div className="space-y-1 max-h-72 overflow-y-auto">
        {results.map((r) => (
          <button
            key={r.fdcId}
            onClick={() => onFound({ name: r.name, brand: r.brand, per100g: r.per100g, servingG: r.servingG, servingLabel: r.servingLabel })}
            className="flex w-full flex-col items-start rounded-xl border border-surface-2 bg-surface-2 px-3 py-2.5 text-left active:bg-surface"
          >
            <span className="font-medium leading-snug text-sm">{r.name}</span>
            <div className="mt-0.5 flex gap-2 text-xs text-muted flex-wrap">
              {r.brand && <span>{r.brand}</span>}
              <span>{r.per100g.calories} kcal · P{r.per100g.protein}g C{r.per100g.carbs}g F{r.per100g.fat}g / 100g</span>
            </div>
          </button>
        ))}
      </div>

      <button className="btn-ghost w-full" onClick={onCancel}>Cancel</button>
    </div>
  );
}

// ─── Manual entry ──────────────────────────────────────────────────────────

const EMPTY = { name: "", calories: "", protein: "", carbs: "", fat: "", addedSugar: "", fiber: "", servingNotes: "" };
type K = keyof typeof EMPTY;

function ManualMode({
  date,
  onSaved,
  onCancel,
}: {
  date: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({ ...EMPTY });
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
          autoFocus
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(["calories", "protein", "carbs", "fat", "addedSugar", "fiber"] as K[]).map((k) => (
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
      <div className="flex gap-3">
        <button className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
        <button className="btn-primary flex-1" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Add food"}
        </button>
      </div>
    </div>
  );
}

// ─── Confirm (quantity picker) — used by nutrition page after scan/search ───

function scale(n: number, g: number) { return Math.round(n * g / 100 * 10) / 10; }

export function ConfirmSheet({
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
  const [unit, setUnit] = useState<"grams" | "serving">(food.servingG ? "serving" : "grams");
  const [qty,  setQty]  = useState(food.servingG ? "1" : "100");
  const [busy, setBusy] = useState(false);

  const grams = unit === "serving"
    ? (Number(qty) || 0) * (food.servingG ?? 100)
    : Number(qty) || 0;

  const s = {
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
        calories:     s.calories,
        protein:      s.protein,
        carbs:        s.carbs,
        fat:          s.fat,
        fiber:        s.fiber,
        addedSugar:   s.sugar,
        servingNotes: unit === "serving"
          ? `${qty} × ${food.servingLabel ?? food.servingG + "g"}`
          : `${grams}g`,
      });
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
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

      {/* Qty input */}
      <div>
        <label className="label">
          {unit === "serving" ? `Servings (1 = ${food.servingG}g)` : "Amount in grams"}
        </label>
        <input
          className="field text-center text-xl font-bold"
          type="number"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          min="0"
        />
      </div>

      {/* Scaled preview */}
      <div className="rounded-xl bg-surface-2 px-4 py-3">
        <p className="mb-2 text-xs font-semibold text-muted uppercase tracking-wide">
          Nutrition for {unit === "serving" ? `${qty} serving${Number(qty) !== 1 ? "s" : ""}` : `${grams}g`}
        </p>
        <div className="grid grid-cols-3 gap-y-2 text-center text-sm">
          {[
            { label: "Calories", val: s.calories, unit: "kcal", hi: true },
            { label: "Protein",  val: s.protein,  unit: "g" },
            { label: "Carbs",    val: s.carbs,    unit: "g" },
            { label: "Fat",      val: s.fat,      unit: "g" },
            { label: "Fiber",    val: s.fiber,    unit: "g" },
            { label: "Sugar",    val: s.sugar,    unit: "g" },
          ].map((n) => (
            <div key={n.label}>
              <div className={`font-bold ${n.hi ? "text-brand text-lg" : "text-base"}`}>{n.val}</div>
              <div className="text-[10px] text-muted">{n.label} {n.unit}</div>
            </div>
          ))}
        </div>
      </div>

      <button className="btn-primary w-full" disabled={busy || grams <= 0} onClick={log}>
        {busy ? "Logging…" : "Log food"}
      </button>
      <button className="btn-ghost w-full" onClick={onBack}>← Back</button>
    </div>
  );
}
