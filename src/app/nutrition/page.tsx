"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { DayData, FoodEntry, NutritionGoals } from "@/lib/types";
import { todayStr } from "@/lib/dates";
import { Page, DateNav, ProgressBar, Sheet, Empty } from "@/components/ui";
import { FoodLookup, ConfirmSheet, FoodAddMode, FoundFood } from "@/components/FoodLookup";

const MACROS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein",  label: "Protein",  unit: "g" },
  { key: "carbs",    label: "Carbs",    unit: "g" },
  { key: "fat",      label: "Fat",      unit: "g" },
  { key: "addedSugar", label: "Added sugar", unit: "g" },
  { key: "fiber",    label: "Fiber",    unit: "g" },
] as const;

type FoodKey = (typeof MACROS)[number]["key"];
const emptyFood = { name: "", calories: "", protein: "", carbs: "", fat: "", addedSugar: "", fiber: "", servingNotes: "" };

export default function NutritionPage() {
  const [date, setDate] = useState(todayStr());
  const [day, setDay] = useState<DayData | null>(null);
  const [addMode, setAddMode] = useState<FoodAddMode>(null);
  const [foundFood, setFoundFood] = useState<FoundFood | null>(null);
  const [showGoals, setShowGoals] = useState(false);
  const [editing, setEditing] = useState<FoodEntry | null>(null);

  const load = useCallback(() => {
    api.get<DayData>(`/api/day?date=${date}`).then(setDay).catch(() => {});
  }, [date]);
  useEffect(() => load(), [load]);

  // When date changes, close any open add panel
  useEffect(() => { setAddMode(null); setFoundFood(null); }, [date]);

  function pickMode(m: FoodAddMode) {
    // Tap same button again → close
    setAddMode(prev => prev === m ? null : m);
    setFoundFood(null);
  }

  async function del(id: string) {
    await api.del(`/api/food/${id}`);
    load();
  }

  const g = day?.nutrition.goals;
  const t = day?.nutrition.totals;

  return (
    <Page
      title="Nutrition"
      right={
        <button onClick={() => setShowGoals(true)} className="text-sm text-brand">
          Goals
        </button>
      }
    >
      <DateNav date={date} onChange={setDate} />

      {/* Macro progress bars */}
      {t && g && (
        <section className="card mb-4 space-y-3">
          {MACROS.map((m) => (
            <div key={m.key}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{m.label}</span>
                <span className="text-muted">
                  {Math.round((t as any)[m.key])}/{(g as any)[m.key]} {m.unit}
                </span>
              </div>
              <ProgressBar
                value={(t as any)[m.key]}
                goal={(g as any)[m.key]}
                mode={m.key === "addedSugar" ? "limit" : "reach"}
              />
            </div>
          ))}
        </section>
      )}

      {/* ── Add food row ───────────────────────────────────────────────── */}
      <div className="mb-3 flex gap-2">
        {(["scan", "search", "manual"] as const).map((m) => {
          const labels: Record<typeof m, string> = {
            scan:   "📷 Scan",
            search: "🔍 Search",
            manual: "✏️ Manual",
          };
          const active = addMode === m;
          return (
            <button
              key={m}
              onClick={() => pickMode(m)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-brand text-black"
                  : "bg-surface-2 text-foreground border border-surface-2"
              }`}
            >
              {labels[m]}
            </button>
          );
        })}
      </div>

      {/* ── Inline add panel ─────────────────────────────────────────────── */}
      {addMode && !foundFood && (
        <div className="card mb-4">
          <FoodLookup
            mode={addMode}
            date={date}
            onFound={(food) => { setFoundFood(food); setAddMode(null); }}
            onSaved={() => { setAddMode(null); load(); }}
            onCancel={() => setAddMode(null)}
          />
        </div>
      )}

      {/* ── Food log ──────────────────────────────────────────────────────── */}
      <section className="space-y-2">
        {day && day.nutrition.entries.length === 0 && !addMode && (
          <Empty>No food logged. Tap a button above to add.</Empty>
        )}
        {day?.nutrition.entries.map((f) => (
          <div key={f.id} className="card flex items-center justify-between py-3">
            <div className="min-w-0">
              <div className="truncate font-medium">{f.name}</div>
              <div className="text-xs text-muted">
                {Math.round(f.calories)} kcal · P{Math.round(f.protein)} C{Math.round(f.carbs)} F{Math.round(f.fat)}
                {f.servingNotes ? ` · ${f.servingNotes}` : ""}
              </div>
            </div>
            <div className="ml-3 flex shrink-0 gap-3 text-sm">
              <button className="text-brand" onClick={() => setEditing(f)}>Edit</button>
              <button className="text-muted" onClick={() => del(f.id)}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      {/* ── Confirm sheet (after barcode / search finds a food) ─────────── */}
      {foundFood && (
        <Sheet
          open
          onClose={() => setFoundFood(null)}
          title={foundFood.name}
        >
          <ConfirmSheet
            food={foundFood}
            date={date}
            onSaved={() => { setFoundFood(null); load(); }}
            onBack={() => setFoundFood(null)}
          />
        </Sheet>
      )}

      {/* ── Edit food sheet ───────────────────────────────────────────────── */}
      <FoodSheet
        open={!!editing}
        editing={editing}
        date={date}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />

      {/* ── Goals sheet ──────────────────────────────────────────────────── */}
      {g && (
        <GoalsSheet
          open={showGoals}
          goals={g}
          onClose={() => setShowGoals(false)}
          onSaved={() => { setShowGoals(false); load(); }}
        />
      )}
    </Page>
  );
}

// ── Edit food sheet (only for editing existing entries) ───────────────────────

function FoodSheet({
  open, editing, date, onClose, onSaved,
}: {
  open: boolean; editing: FoodEntry | null; date: string;
  onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({ ...emptyFood });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) {
      setForm({
        name: editing.name,
        calories: String(editing.calories),
        protein: String(editing.protein),
        carbs: String(editing.carbs),
        fat: String(editing.fat),
        addedSugar: String(editing.addedSugar),
        fiber: String(editing.fiber),
        servingNotes: editing.servingNotes ?? "",
      });
    }
  }, [editing]);

  async function save() {
    if (!form.name.trim() || !editing) return;
    setBusy(true);
    try {
      await api.patch(`/api/food/${editing.id}`, {
        ...form, date,
        calories: Number(form.calories) || 0,
        protein: Number(form.protein) || 0,
        carbs: Number(form.carbs) || 0,
        fat: Number(form.fat) || 0,
        addedSugar: Number(form.addedSugar) || 0,
        fiber: Number(form.fiber) || 0,
      });
      onSaved();
    } finally { setBusy(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Edit food">
      <div className="space-y-3">
        <div>
          <label className="label">Food name</label>
          <input className="field" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(["calories", "protein", "carbs", "fat", "addedSugar", "fiber"] as FoodKey[]).map((k) => (
            <div key={k}>
              <label className="label capitalize">{k === "addedSugar" ? "Added sugar" : k}</label>
              <input className="field" type="number" inputMode="decimal" placeholder="0"
                value={(form as any)[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </div>
          ))}
        </div>
        <div>
          <label className="label">Serving notes</label>
          <input className="field" value={form.servingNotes}
            onChange={(e) => setForm({ ...form, servingNotes: e.target.value })} />
        </div>
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </Sheet>
  );
}

// ── Goals sheet ───────────────────────────────────────────────────────────────

function GoalsSheet({
  open, goals, onClose, onSaved,
}: {
  open: boolean; goals: NutritionGoals; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(Object.fromEntries(
        ["calories", "protein", "carbs", "fat", "addedSugar", "fiber", "water"].map((k) => [
          k, String((goals as any)[k]),
        ])
      ));
    }
  }, [open, goals]);

  async function save() {
    setBusy(true);
    try {
      await api.put("/api/nutrition-goals",
        Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v) || 0]))
      );
      onSaved();
    } finally { setBusy(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Daily nutrition goals">
      <div className="grid grid-cols-2 gap-3">
        {[
          ["calories", "Calories (kcal)"],
          ["protein",  "Protein (g)"],
          ["carbs",    "Carbs (g)"],
          ["fat",      "Fat (g)"],
          ["addedSugar", "Added sugar (g)"],
          ["fiber",    "Fiber (g)"],
          ["water",    "Water (ml)"],
        ].map(([k, label]) => (
          <div key={k}>
            <label className="label">{label}</label>
            <input className="field" type="number" inputMode="numeric"
              value={form[k] ?? ""}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <button className="btn-primary mt-4 w-full" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Save goals"}
      </button>
    </Sheet>
  );
}
