"use client";
import { useState, useRef, useCallback } from "react";
import { Sheet } from "@/components/ui";
import { parseFood, parseWorkout } from "@/lib/voiceParse";
import { api } from "@/lib/client";
import { Workout } from "@/lib/types";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FoodForm {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  addedSugar: string;
  servingNotes: string;
}

interface WorkoutForm {
  exercise: string;
  sets: string;
  reps: string;
  weight: string;
  unit: "lb" | "kg";
  workoutId: string; // which workout to add to
}

type Mode = "food" | "workout";
type RecordState = "idle" | "listening" | "processing";

// ─── SpeechRecognition shim ───────────────────────────────────────────────────

// SpeechRecognition is not in TypeScript's DOM lib by default
type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onresult: ((e: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionCtor;
    webkitSpeechRecognition: SpeechRecognitionCtor;
  }
}

function getSpeechAPI(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

// ─── Main component ───────────────────────────────────────────────────────────

interface VoiceInputProps {
  mode: Mode;
  date: string;
  workouts?: Workout[]; // current day's workouts (lifting page)
  onSaved: () => void;
}

export function VoiceInput({ mode, date, workouts = [], onSaved }: VoiceInputProps) {
  const [recordState, setRecordState] = useState<RecordState>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [foodForm, setFoodForm] = useState<FoodForm | null>(null);
  const [workoutForm, setWorkoutForm] = useState<WorkoutForm | null>(null);
  const recRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);

  const startListening = useCallback(() => {
    const API = getSpeechAPI();
    if (!API) {
      setError("Voice input isn't supported in this browser. Try Chrome or Safari.");
      return;
    }
    setError("");
    setTranscript("");

    const rec = new API();
    recRef.current = rec;
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setRecordState("listening");

    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setTranscript(text);
      setRecordState("processing");
      handleParse(text);
    };

    rec.onerror = (e) => {
      setError(e.error === "not-allowed"
        ? "Microphone access denied. Allow it in browser settings."
        : `Voice error: ${e.error}`);
      setRecordState("idle");
    };

    rec.onend = () => {
      if (recordState === "listening") setRecordState("idle");
    };

    rec.start();
  }, [mode, workouts, date]); // eslint-disable-line react-hooks/exhaustive-deps

  function stopListening() {
    recRef.current?.stop();
    setRecordState("idle");
  }

  function handleParse(text: string) {
    if (mode === "food") {
      const parsed = parseFood(text);
      if (!parsed || (!parsed.name && !parsed.calories)) {
        setError(`Couldn't parse that. Try: "I ate Greek yogurt and it was 150 calories and 20 grams of protein"`);
        setRecordState("idle");
        return;
      }
      setFoodForm({
        name: parsed.name ?? "",
        calories: parsed.calories ? String(parsed.calories) : "",
        protein: parsed.protein ? String(parsed.protein) : "",
        carbs: parsed.carbs ? String(parsed.carbs) : "",
        fat: parsed.fat ? String(parsed.fat) : "",
        fiber: parsed.fiber ? String(parsed.fiber) : "",
        addedSugar: parsed.addedSugar ? String(parsed.addedSugar) : "",
        servingNotes: "",
      });
      setShowConfirm(true);
    } else {
      const parsed = parseWorkout(text);
      if (!parsed || (!parsed.exercise && !parsed.sets && !parsed.weight)) {
        setError(`Couldn't parse that. Try: "I did 3 sets of 5 at 225 pounds for Bench Press"`);
        setRecordState("idle");
        return;
      }
      // Default workout: first of today, else empty (will auto-create)
      const defaultWorkoutId = workouts[0]?.id ?? "";
      setWorkoutForm({
        exercise: parsed.exercise ?? "",
        sets: parsed.sets ? String(parsed.sets) : "",
        reps: parsed.reps ? String(parsed.reps) : "",
        weight: parsed.weight ? String(parsed.weight) : "",
        unit: parsed.unit ?? "lb",
        workoutId: defaultWorkoutId,
      });
      setShowConfirm(true);
    }
    setRecordState("idle");
  }

  function dismiss() {
    setShowConfirm(false);
    setFoodForm(null);
    setWorkoutForm(null);
    setError("");
    setTranscript("");
  }

  // ── Mic button ──────────────────────────────────────────────────────────────

  const isListening = recordState === "listening";

  return (
    <>
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={isListening ? stopListening : startListening}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition-all ${
            isListening
              ? "animate-pulse bg-red-500 text-white shadow-lg shadow-red-500/40"
              : "bg-surface-2 text-muted hover:bg-brand hover:text-black"
          }`}
          title={isListening ? "Stop recording" : "Voice input"}
          aria-label={isListening ? "Stop recording" : "Start voice input"}
        >
          <MicIcon />
        </button>
        {isListening && (
          <span className="text-[10px] text-red-400 animate-pulse">Listening…</span>
        )}
      </div>

      {error && (
        <p className="mt-2 text-center text-xs text-[rgb(var(--bad))]">{error}</p>
      )}

      {/* Food confirmation */}
      {mode === "food" && foodForm && (
        <FoodConfirmSheet
          open={showConfirm}
          transcript={transcript}
          form={foodForm}
          date={date}
          onChange={setFoodForm}
          onClose={dismiss}
          onSaved={() => { dismiss(); onSaved(); }}
        />
      )}

      {/* Workout confirmation */}
      {mode === "workout" && workoutForm && (
        <WorkoutConfirmSheet
          open={showConfirm}
          transcript={transcript}
          form={workoutForm}
          date={date}
          workouts={workouts}
          onChange={setWorkoutForm}
          onClose={dismiss}
          onSaved={() => { dismiss(); onSaved(); }}
        />
      )}
    </>
  );
}

// ─── Food confirm sheet ───────────────────────────────────────────────────────

function FoodConfirmSheet({
  open, transcript, form, date, onChange, onClose, onSaved,
}: {
  open: boolean;
  transcript: string;
  form: FoodForm;
  date: string;
  onChange: (f: FoodForm) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    if (!form.name.trim()) { setErr("Food name is required"); return; }
    setBusy(true);
    setErr("");
    try {
      await api.post("/api/food", {
        date,
        name: form.name.trim(),
        calories: Number(form.calories) || 0,
        protein: Number(form.protein) || 0,
        carbs: Number(form.carbs) || 0,
        fat: Number(form.fat) || 0,
        fiber: Number(form.fiber) || 0,
        addedSugar: Number(form.addedSugar) || 0,
        servingNotes: form.servingNotes || null,
      });
      onSaved();
    } catch (e: any) {
      setErr(e.message ?? "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, key: keyof FoodForm, opts?: { type?: string; placeholder?: string }) => (
    <div key={key}>
      <label className="label">{label}</label>
      <input
        className="field"
        type={opts?.type ?? "text"}
        inputMode={opts?.type === "number" ? "decimal" : undefined}
        placeholder={opts?.placeholder ?? "0"}
        value={(form as any)[key]}
        onChange={(e) => onChange({ ...form, [key]: e.target.value })}
      />
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Voice — confirm food entry">
      {transcript && (
        <p className="mb-3 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted italic">
          "{transcript}"
        </p>
      )}
      <div className="space-y-3">
        {field("Food name", "name", { placeholder: "e.g. Greek Yogurt" })}
        <div className="grid grid-cols-2 gap-3">
          {field("Calories", "calories", { type: "number" })}
          {field("Protein (g)", "protein", { type: "number" })}
          {field("Carbs (g)", "carbs", { type: "number" })}
          {field("Fat (g)", "fat", { type: "number" })}
          {field("Fiber (g)", "fiber", { type: "number" })}
          {field("Added sugar (g)", "addedSugar", { type: "number" })}
        </div>
        {field("Serving notes (optional)", "servingNotes", { placeholder: "e.g. 1 cup" })}
        {err && <p className="text-xs text-[rgb(var(--bad))]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Add food entry"}
        </button>
      </div>
    </Sheet>
  );
}

// ─── Workout confirm sheet ────────────────────────────────────────────────────

function WorkoutConfirmSheet({
  open, transcript, form, date, workouts, onChange, onClose, onSaved,
}: {
  open: boolean;
  transcript: string;
  form: WorkoutForm;
  date: string;
  workouts: Workout[];
  onChange: (f: WorkoutForm) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    if (!form.exercise.trim()) { setErr("Exercise name is required"); return; }
    const sets = parseInt(form.sets) || 1;
    const reps = parseInt(form.reps) || 0;
    const weight = parseFloat(form.weight) || 0;
    if (!reps) { setErr("Reps are required"); return; }

    setBusy(true);
    setErr("");
    try {
      // 1. Get or create a workout for today
      let workoutId = form.workoutId;
      if (!workoutId) {
        const w = await api.post<{ id: string }>("/api/workouts", { date, name: null });
        workoutId = w.id;
      }

      // 2. Create the exercise
      const ex = await api.post<{ id: string }>("/api/exercises", {
        workoutId,
        name: form.exercise.trim(),
      });

      // 3. Add N sets
      for (let i = 0; i < sets; i++) {
        await api.post("/api/sets", {
          exerciseId: ex.id,
          weight,
          reps,
          unit: form.unit,
        });
      }

      onSaved();
    } catch (e: any) {
      setErr(e.message ?? "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Voice — confirm workout">
      {transcript && (
        <p className="mb-3 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted italic">
          "{transcript}"
        </p>
      )}
      <div className="space-y-3">
        <div>
          <label className="label">Exercise name</label>
          <input
            className="field"
            placeholder="e.g. Bench Press"
            value={form.exercise}
            onChange={(e) => onChange({ ...form, exercise: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Sets</label>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              placeholder="3"
              value={form.sets}
              onChange={(e) => onChange({ ...form, sets: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Reps</label>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              placeholder="5"
              value={form.reps}
              onChange={(e) => onChange({ ...form, reps: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Weight</label>
            <input
              className="field"
              type="number"
              inputMode="decimal"
              placeholder="135"
              value={form.weight}
              onChange={(e) => onChange({ ...form, weight: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label">Unit</label>
          <div className="flex gap-2">
            {(["lb", "kg"] as const).map((u) => (
              <button
                key={u}
                onClick={() => onChange({ ...form, unit: u })}
                className={`flex-1 rounded-xl border py-2 text-sm font-medium transition-colors ${
                  form.unit === u
                    ? "border-brand bg-brand text-black"
                    : "border-surface-2 bg-surface-2 text-muted"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        {workouts.length > 1 && (
          <div>
            <label className="label">Add to workout</label>
            <select
              className="field"
              value={form.workoutId}
              onChange={(e) => onChange({ ...form, workoutId: e.target.value })}
            >
              <option value="">+ Create new workout</option>
              {workouts.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name || "Workout"}
                </option>
              ))}
            </select>
          </div>
        )}
        {workouts.length === 0 && (
          <p className="text-xs text-muted">No workout today yet — one will be created automatically.</p>
        )}
        {err && <p className="text-xs text-[rgb(var(--bad))]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : `Add ${form.sets || 1} set${parseInt(form.sets) !== 1 ? "s" : ""}`}
        </button>
      </div>
    </Sheet>
  );
}

// ─── Mic icon ─────────────────────────────────────────────────────────────────

function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 1a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4zm-7 10a1 1 0 0 1 2 0 5 5 0 0 0 10 0 1 1 0 0 1 2 0 7 7 0 0 1-6 6.93V20h2a1 1 0 0 1 0 2H9a1 1 0 0 1 0-2h2v-2.07A7 7 0 0 1 5 11z"/>
    </svg>
  );
}
