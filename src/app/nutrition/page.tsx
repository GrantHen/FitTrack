"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { DayData, FoodEntry, NutritionGoals } from "@/lib/types";
import { todayStr } from "@/lib/dates";
import { Page, DateNav, ProgressBar, Sheet, Empty } from "@/components/ui";
import { VoiceInput } from "@/components/VoiceInput";
import { FoodLookup } from "@/components/FoodLookup";

const MACROS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "addedSugar", label: "Added sugar", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
] as const;

type FoodKey = (typeof MACROS)[number]["key"];
const emptyFood = {
  name: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
  addedSugar: "",
  fiber: "",
  servingNotes: "",
};

export default function NutritionPage() {
  const [date, setDate] = useState(todayStr());
  const [day, setDay] = useState<DayData | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showLookup, setShowLookup] = useState(false);
  const [showGoals, setShowGoals] = useState(false);
  const [editing, setEditing] = useState<FoodEntry | null>(null);

  const load = useCallback(() => {
    api.get<DayData>(`/api/day?date=${date}`).then(setDay).catch(() => {});
  }, [date]);
  useEffect(() => load(), [load]);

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

      <div className="mb-4 space-y-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLookup(true)}
            className="btn-primary flex-1 py-3"
          >
            📷 Scan / Search
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="btn-ghost flex-1 py-3"
          >
            ✏️ Manual
          </button>
          <VoiceInput mode="food" date={date} onSaved={load} />
        </div>
      </div>

      <section className="space-y-2">
        {day && day.nutrition.entries.length === 0 && <Empty>No food logged this day.</Empty>}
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

      {/* Barcode / search / manual lookup sheet */}
      <FoodLookup
        open={showLookup}
        date={date}
        onClose={() => setShowLookup(false)}
        onSaved={() => { setShowLookup(false); load(); }}
      />

      {/* Add / edit food sheet (existing manual entry, also used for edit) */}
      <FoodSheet
        open={showAdd || !!editing}
        editing={editing}
        date={date}
        onClose={() => {
          setShowAdd(false);
          setEditing(null);
        }}
        onSaved={() => {
          setShowAdd(false);
          setEditing(null);
          load();
        }}
      />

      {/* Goals sheet */}
      {g && (
        <GoalsSheet
          open={showGoals}
          goals={g}
          onClose={() => setShowGoals(false)}
          onSaved={() => {
            setShowGoals(false);
            load();
          }}
        />
      )}
    </Page>
  );
}

function FoodSheet({
  open,
  editing,
  date,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: FoodEntry | null;
  date: string;
  onClose: () => void;
  onSaved: () => void;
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
    } else if (open) {
      setForm({ ...emptyFood });
    }
  }, [editing, open]);

  async function save() {
    if (!form.name.trim()) return;
    setBusy(true);
    const payload = {
      ...form,
      date,
      calories: Number(form.calories) || 0,
      protein: Number(form.protein) || 0,
      carbs: Number(form.carbs) || 0,
      fat: Number(form.fat) || 0,
      addedSugar: Number(form.addedSugar) || 0,
      fiber: Number(form.fiber) || 0,
    };
    try {
      if (editing) await api.patch(`/api/food/${editing.id}`, payload);
      else await api.post("/api/food", payload);
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Edit food" : "Add food"}>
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
                value={(form as any)[k]}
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
          {busy ? "Saving…" : editing ? "Save changes" : "Add food"}
        </button>
      </div>
    </Sheet>
  );
}

function GoalsSheet({
  open,
  goals,
  onClose,
  onSaved,
}: {
  open: boolean;
  goals: NutritionGoals;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(
        Object.fromEntries(
          ["calories", "protein", "carbs", "fat", "addedSugar", "fiber", "water"].map((k) => [
            k,
            String((goals as any)[k]),
          ])
        )
      );
    }
  }, [open, goals]);

  async function save() {
    setBusy(true);
    try {
      await api.put("/api/nutrition-goals", Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v) || 0])));
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Daily nutrition goals">
      <div className="grid grid-cols-2 gap-3">
        {[
          ["calories", "Calories (kcal)"],
          ["protein", "Protein (g)"],
          ["carbs", "Carbs (g)"],
          ["fat", "Fat (g)"],
          ["addedSugar", "Added sugar (g)"],
          ["fiber", "Fiber (g)"],
          ["water", "Water (ml)"],
        ].map(([k, label]) => (
          <div key={k}>
            <label className="label">{label}</label>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              value={form[k] ?? ""}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <button className="btn-primary mt-4 w-full" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Save goals"}
      </button>
    </Sheet>
  );
}
