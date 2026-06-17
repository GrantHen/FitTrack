"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { DayData, FoodEntry, NutritionGoals } from "@/lib/types";
import { todayStr } from "@/lib/dates";
import { Page, DateNav, ProgressBar, Sheet, Empty } from "@/components/ui";
import { FoodLookup, ConfirmSheet, FoodAddMode, FoundFood } from "@/components/FoodLookup";

const MACROS = [
  { key: "calories",   label: "Calories",    unit: "kcal" },
  { key: "protein",    label: "Protein",     unit: "g" },
  { key: "carbs",      label: "Carbs",       unit: "g" },
  { key: "fat",        label: "Fat",         unit: "g" },
  { key: "addedSugar", label: "Added sugar", unit: "g" },
  { key: "fiber",      label: "Fiber",       unit: "g" },
] as const;

type FoodKey = (typeof MACROS)[number]["key"];
const emptyFood = { name: "", calories: "", protein: "", carbs: "", fat: "", addedSugar: "", fiber: "", servingNotes: "" };

type AddTab = "recent" | "scan" | "search" | "manual" | "myfoods" | null;

interface RecentFood {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  addedSugar: number;
  servingNotes?: string | null;
}

interface CustomMealIngredient {
  id?: string;
  name: string;
  calories: number | string;
  protein: number | string;
  carbs: number | string;
  fat: number | string;
  fiber: number | string;
  addedSugar: number | string;
  servingNotes: string;
}

interface CustomMeal {
  id: string;
  name: string;
  description?: string;
  ingredients: (CustomMealIngredient & { id: string })[];
}

const emptyIngredient = (): CustomMealIngredient => ({
  name: "", calories: "", protein: "", carbs: "", fat: "", fiber: "", addedSugar: "", servingNotes: "",
});

export default function NutritionPage() {
  const [date, setDate] = useState(todayStr());
  const [day, setDay]   = useState<DayData | null>(null);
  const [addTab, setAddTab]     = useState<AddTab>(null);
  const [foundFood, setFoundFood] = useState<FoundFood | null>(null);
  const [showGoals, setShowGoals] = useState(false);
  const [editing, setEditing]   = useState<FoodEntry | null>(null);

  // Recent foods
  const [recentFoods, setRecentFoods] = useState<RecentFood[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [quickAdding, setQuickAdding] = useState<string | null>(null);

  // My Foods
  const [myMeals, setMyMeals] = useState<CustomMeal[]>([]);
  const [showMealBuilder, setShowMealBuilder] = useState(false);
  const [editingMeal, setEditingMeal] = useState<CustomMeal | null>(null);
  const [loggingMeal, setLoggingMeal] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<DayData>(`/api/day?date=${date}`).then(setDay).catch(() => {});
  }, [date]);
  useEffect(() => load(), [load]);

  useEffect(() => { setAddTab(null); setFoundFood(null); }, [date]);

  function pickTab(t: AddTab) {
    const next = addTab === t ? null : t;
    setAddTab(next);
    setFoundFood(null);
    if (next === "recent" && recentFoods.length === 0) loadRecent();
    if (next === "myfoods") loadMyMeals();
  }

  async function loadRecent() {
    setRecentLoading(true);
    try {
      const foods = await api.get<RecentFood[]>("/api/food/recent");
      setRecentFoods(foods);
    } catch { /* ignore */ } finally {
      setRecentLoading(false);
    }
  }

  async function loadMyMeals() {
    try {
      const meals = await api.get<CustomMeal[]>("/api/my-foods");
      setMyMeals(meals);
    } catch { /* ignore */ }
  }

  async function quickAdd(food: RecentFood) {
    setQuickAdding(food.name);
    try {
      await api.post("/api/food", { ...food, date });
      load();
    } catch { /* ignore */ } finally {
      setQuickAdding(null);
    }
  }

  async function logMeal(meal: CustomMeal) {
    setLoggingMeal(meal.id);
    try {
      await api.post(`/api/my-foods/${meal.id}/log`, { date });
      load();
      setAddTab(null);
    } catch { /* ignore */ } finally {
      setLoggingMeal(null);
    }
  }

  async function deleteMeal(id: string) {
    await api.del(`/api/my-foods/${id}`);
    setMyMeals((prev) => prev.filter((m) => m.id !== id));
  }

  async function del(id: string) {
    await api.del(`/api/food/${id}`);
    load();
  }

  const g = day?.nutrition.goals;
  const t = day?.nutrition.totals;

  const TABS: { id: AddTab; label: string }[] = [
    { id: "recent",  label: "🕐 Recent" },
    { id: "scan",    label: "📷 Scan" },
    { id: "search",  label: "🔍 Search" },
    { id: "manual",  label: "✏️ Manual" },
    { id: "myfoods", label: "⭐ My Foods" },
  ];

  // Map tab to FoodAddMode for FoodLookup
  const foodLookupMode: FoodAddMode =
    addTab === "scan" ? "scan" : addTab === "search" ? "search" : addTab === "manual" ? "manual" : null;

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

      {/* ── Add food tabs ─────────────────────────────────────────────────── */}
      <div className="mb-3 overflow-x-auto">
        <div className="flex gap-2 pb-1" style={{ minWidth: "max-content" }}>
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => pickTab(id)}
              className={`rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                addTab === id
                  ? "bg-brand text-black"
                  : "bg-surface-2 text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab content ──────────────────────────────────────────────────── */}
      {addTab && !foundFood && (
        <div className="card mb-4">

          {/* Recent foods */}
          {addTab === "recent" && (
            <div className="space-y-2">
              <p className="text-xs text-muted mb-3">Tap + to quickly re-log a recent food</p>
              {recentLoading && <p className="text-sm text-muted text-center py-4">Loading…</p>}
              {!recentLoading && recentFoods.length === 0 && (
                <Empty>No recent foods yet — start logging to see them here.</Empty>
              )}
              {recentFoods.map((food) => (
                <div
                  key={food.name}
                  className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-sm">{food.name}</div>
                    <div className="text-xs text-muted mt-0.5">
                      {Math.round(food.calories)} kcal · P{Math.round(food.protein)}g C{Math.round(food.carbs)}g F{Math.round(food.fat)}g
                      {food.servingNotes ? ` · ${food.servingNotes}` : ""}
                    </div>
                  </div>
                  <button
                    onClick={() => quickAdd(food)}
                    disabled={quickAdding === food.name}
                    className="ml-3 shrink-0 rounded-xl bg-brand px-3 py-1.5 text-sm font-bold text-black disabled:opacity-50"
                  >
                    {quickAdding === food.name ? "…" : "+"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Barcode / Search / Manual — delegate to FoodLookup */}
          {foodLookupMode && (
            <FoodLookup
              mode={foodLookupMode}
              date={date}
              onFound={(food) => { setFoundFood(food); setAddTab(null); }}
              onSaved={() => { setAddTab(null); load(); }}
              onCancel={() => setAddTab(null)}
            />
          )}

          {/* My Foods */}
          {addTab === "myfoods" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted">Your saved custom meals</p>
                <button
                  onClick={() => { setEditingMeal(null); setShowMealBuilder(true); }}
                  className="text-sm font-semibold text-brand"
                >
                  + New meal
                </button>
              </div>
              {myMeals.length === 0 && (
                <Empty>No custom meals yet — create one to quickly log meal-prep dishes.</Empty>
              )}
              {myMeals.map((meal) => {
                const totals = meal.ingredients.reduce(
                  (a, i) => ({
                    cal: a.cal + Number(i.calories),
                    pro: a.pro + Number(i.protein),
                    carb: a.carb + Number(i.carbs),
                    fat: a.fat + Number(i.fat),
                  }),
                  { cal: 0, pro: 0, carb: 0, fat: 0 }
                );
                return (
                  <div key={meal.id} className="rounded-xl bg-surface-2 px-3 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm">{meal.name}</div>
                        {meal.description && <div className="text-xs text-muted mt-0.5">{meal.description}</div>}
                        <div className="text-xs text-muted mt-1">
                          {meal.ingredients.length} ingredient{meal.ingredients.length !== 1 ? "s" : ""} ·{" "}
                          {Math.round(totals.cal)} kcal · P{Math.round(totals.pro)}g C{Math.round(totals.carb)}g F{Math.round(totals.fat)}g
                        </div>
                      </div>
                      <div className="flex gap-3 text-sm shrink-0">
                        <button
                          className="text-brand"
                          onClick={() => { setEditingMeal(meal); setShowMealBuilder(true); }}
                        >
                          Edit
                        </button>
                        <button className="text-muted" onClick={() => deleteMeal(meal.id)}>Delete</button>
                      </div>
                    </div>
                    <button
                      onClick={() => logMeal(meal)}
                      disabled={loggingMeal === meal.id}
                      className="mt-2.5 w-full rounded-xl bg-brand py-2 text-sm font-bold text-black disabled:opacity-50"
                    >
                      {loggingMeal === meal.id ? "Logging…" : "Log this meal"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Food log ──────────────────────────────────────────────────────── */}
      <section className="space-y-2">
        {day && day.nutrition.entries.length === 0 && !addTab && (
          <Empty>No food logged. Tap a tab above to add.</Empty>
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
        <Sheet open onClose={() => setFoundFood(null)} title={foundFood.name}>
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

      {/* ── Meal builder sheet ────────────────────────────────────────────── */}
      <MealBuilderSheet
        open={showMealBuilder}
        existing={editingMeal}
        onClose={() => { setShowMealBuilder(false); setEditingMeal(null); }}
        onSaved={() => { setShowMealBuilder(false); setEditingMeal(null); loadMyMeals(); }}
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

// ── Meal Builder Sheet ────────────────────────────────────────────────────────

function MealBuilderSheet({
  open,
  existing,
  onClose,
  onSaved,
}: {
  open: boolean;
  existing: CustomMeal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName]     = useState("");
  const [desc, setDesc]     = useState("");
  const [ingredients, setIngredients] = useState<CustomMealIngredient[]>([emptyIngredient()]);
  const [busy, setBusy]     = useState(false);

  useEffect(() => {
    if (open) {
      if (existing) {
        setName(existing.name);
        setDesc(existing.description ?? "");
        setIngredients(existing.ingredients.map((i) => ({ ...i, calories: String(i.calories), protein: String(i.protein), carbs: String(i.carbs), fat: String(i.fat), fiber: String(i.fiber), addedSugar: String(i.addedSugar) })));
      } else {
        setName(""); setDesc("");
        setIngredients([emptyIngredient()]);
      }
    }
  }, [open, existing]);

  function setIng(idx: number, key: keyof CustomMealIngredient, val: string) {
    setIngredients((prev) => prev.map((ing, i) => i === idx ? { ...ing, [key]: val } : ing));
  }

  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        description: desc.trim() || null,
        ingredients: ingredients
          .filter((i) => i.name.trim())
          .map((i) => ({
            ...i,
            calories: Number(i.calories) || 0,
            protein: Number(i.protein) || 0,
            carbs: Number(i.carbs) || 0,
            fat: Number(i.fat) || 0,
            fiber: Number(i.fiber) || 0,
            addedSugar: Number(i.addedSugar) || 0,
          })),
      };
      if (existing) {
        await api.put(`/api/my-foods/${existing.id}`, payload);
      } else {
        await api.post("/api/my-foods", payload);
      }
      onSaved();
    } finally { setBusy(false); }
  }

  const KEYS: (keyof CustomMealIngredient)[] = ["calories", "protein", "carbs", "fat", "fiber", "addedSugar"];
  const KEY_LABELS: Record<string, string> = { calories: "Cal", protein: "Pro", carbs: "Carb", fat: "Fat", fiber: "Fib", addedSugar: "Sugar" };

  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit meal" : "New custom meal"}>
      <div className="space-y-4">
        <div>
          <label className="label">Meal name</label>
          <input className="field" placeholder="e.g. Meal prep chicken bowl" value={name}
            onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <input className="field" placeholder="e.g. Prep for the week" value={desc}
            onChange={(e) => setDesc(e.target.value)} />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="label">Ingredients</p>
            <button
              onClick={() => setIngredients((p) => [...p, emptyIngredient()])}
              className="text-sm text-brand font-medium"
            >
              + Add ingredient
            </button>
          </div>
          <div className="space-y-3">
            {ingredients.map((ing, idx) => (
              <div key={idx} className="rounded-xl bg-surface-2 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    className="field flex-1"
                    placeholder="Ingredient name"
                    value={ing.name}
                    onChange={(e) => setIng(idx, "name", e.target.value)}
                  />
                  {ingredients.length > 1 && (
                    <button
                      onClick={() => setIngredients((p) => p.filter((_, i) => i !== idx))}
                      className="shrink-0 text-muted text-lg leading-none"
                    >
                      ×
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {KEYS.map((k) => (
                    <div key={k}>
                      <label className="text-[10px] text-muted uppercase tracking-wide">{KEY_LABELS[k]}</label>
                      <input
                        className="field text-sm"
                        type="number"
                        inputMode="decimal"
                        placeholder="0"
                        value={String(ing[k])}
                        onChange={(e) => setIng(idx, k, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
                <input
                  className="field text-sm"
                  placeholder="Serving notes (optional)"
                  value={ing.servingNotes}
                  onChange={(e) => setIng(idx, "servingNotes", e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Totals preview */}
        {ingredients.some((i) => i.name.trim()) && (
          <div className="rounded-xl bg-surface px-4 py-3 text-center">
            <p className="text-xs text-muted mb-1.5">Total nutrition</p>
            <div className="grid grid-cols-4 gap-1 text-sm">
              {[
                { label: "Cal", val: ingredients.reduce((s, i) => s + (Number(i.calories) || 0), 0), big: true },
                { label: "Pro", val: ingredients.reduce((s, i) => s + (Number(i.protein) || 0), 0) },
                { label: "Carb", val: ingredients.reduce((s, i) => s + (Number(i.carbs) || 0), 0) },
                { label: "Fat", val: ingredients.reduce((s, i) => s + (Number(i.fat) || 0), 0) },
              ].map((n) => (
                <div key={n.label}>
                  <div className={`font-bold ${n.big ? "text-brand" : ""}`}>{Math.round(n.val)}</div>
                  <div className="text-[10px] text-muted">{n.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button className="btn-primary w-full" disabled={busy || !name.trim()} onClick={save}>
          {busy ? "Saving…" : existing ? "Save changes" : "Create meal"}
        </button>
      </div>
    </Sheet>
  );
}

// ── Edit food sheet ───────────────────────────────────────────────────────────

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
