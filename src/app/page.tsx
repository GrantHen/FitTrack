"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { DayData, SleepDebt } from "@/lib/types";
import { todayStr, prettyDate } from "@/lib/dates";
import { Page, ProgressRing, ProgressBar, Empty } from "@/components/ui";

const round = (n: number) => Math.round(n);

// 1 fl oz = 29.5735 ml
const OZ_TO_ML = 29.5735;
const GLASS_ML = Math.round(8 * OZ_TO_ML);   // 8 oz glass = 237 ml
const BOTTLE_ML = Math.round(16 * OZ_TO_ML); // 16 oz bottle = 473 ml

const WATER_OPTIONS = [
  { label: "1 glass", sub: "(8 oz)", ml: GLASS_ML, icon: "🥛" },
  { label: "1 bottle", sub: "(16 oz)", ml: BOTTLE_ML, icon: "🍶" },
  { label: "32 oz", sub: "(~1L)", ml: Math.round(32 * OZ_TO_ML), icon: "💧" },
];

function mlToOz(ml: number) {
  return (ml / OZ_TO_ML).toFixed(0);
}

function glassCount(ml: number): number {
  return Math.floor(ml / GLASS_ML);
}

// Monday of the current week as YYYY-MM-DD
function thisMonday(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

// IF helpers
function parseTime(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
function minutesUntilWindowEnd(endHHMM: string): number {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const endMin = parseTime(endHHMM);
  let diff = endMin - nowMin;
  if (diff < 0) diff += 1440;
  return diff;
}
function isInWindow(startHHMM: string, endHHMM: string): boolean {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const s = parseTime(startHHMM);
  const e = parseTime(endHHMM);
  if (s <= e) return nowMin >= s && nowMin < e;
  // crosses midnight
  return nowMin >= s || nowMin < e;
}
function fmt12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${period}`;
}
function fmtCountdown(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function TodayPage() {
  const [day, setDay] = useState<DayData | null>(null);
  const [sleep, setSleep] = useState<(SleepDebt & { loggedCount?: number }) | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [weekWeight, setWeekWeight] = useState<number | null>(null);
  const [weightInput, setWeightInput] = useState("");
  const [savingWeight, setSavingWeight] = useState(false);
  const [tick, setTick] = useState(0);
  const date = todayStr();

  const load = useCallback(() => {
    api.get<DayData>(`/api/day?date=${date}`).then(setDay).catch(() => {});
    api.get<SleepDebt & { loggedCount: number }>("/api/sleep/debt").then(setSleep).catch(() => {});
    api.get<any>("/api/profile").then(setProfile).catch(() => {});
    // Check for weight entry this week
    api.get<any>(`/api/bodyweight?date=${thisMonday()}`).then((r) => setWeekWeight(r?.weight ?? null)).catch(() => {});
  }, [date]);

  useEffect(() => load(), [load]);

  // Update IF countdown every minute
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  async function addWater(ml: number) {
    await api.post("/api/water", { amountMl: ml, date });
    load();
  }

  async function saveWeight() {
    if (!weightInput) return;
    setSavingWeight(true);
    await api.post("/api/bodyweight", { weight: Number(weightInput), unit: profile?.weightUnit ?? "lb", date: thisMonday() });
    setWeekWeight(Number(weightInput));
    setWeightInput("");
    setSavingWeight(false);
  }

  if (!day) return <Page title="Today">{null}</Page>;

  const g = day.nutrition.goals;
  const t = day.nutrition.totals;
  const cal = g?.calories ?? 0;
  const remaining = Math.max(0, cal - t.calories);

  // IF state
  const ifEnabled = profile?.ifEnabled;
  const ifStart = profile?.ifStart ?? "12:00";
  const ifEnd = profile?.ifEnd ?? "20:00";
  const inWindow = ifEnabled ? isInWindow(ifStart, ifEnd) : false;
  const minsLeft = ifEnabled && inWindow ? minutesUntilWindowEnd(ifEnd) : 0;

  return (
    <Page title="Today" right={<span className="text-sm text-muted">{prettyDate(date)}</span>}>

      {/* Intermittent Fasting card */}
      {ifEnabled && (
        <section className="card mb-4">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-semibold text-muted">Eating window</h2>
            <span className="text-xs text-muted">{fmt12(ifStart)} – {fmt12(ifEnd)}</span>
          </div>
          {inWindow ? (
            <>
              <div className="text-lg font-bold text-green-400">Eating window open 🍽️</div>
              <div className="text-xs text-muted mt-0.5">{fmtCountdown(minsLeft)} remaining</div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-green-400 transition-all"
                  style={{ width: `${Math.min(100, (minsLeft / (parseTime(ifEnd) - parseTime(ifStart) + (parseTime(ifEnd) < parseTime(ifStart) ? 1440 : 0))) * 100)}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="text-lg font-bold text-muted">Fasting 🔒</div>
              <div className="text-xs text-muted mt-0.5">Window opens at {fmt12(ifStart)}</div>
            </>
          )}
        </section>
      )}

      {/* Calorie hero ring */}
      <section className="card mb-4 flex flex-col items-center">
        <ProgressRing
          value={t.calories}
          goal={cal}
          label={<span className="text-4xl font-bold">{round(t.calories)}</span>}
          sublabel={<span className="text-xs text-muted">of {cal} kcal</span>}
        />
        <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-lg font-semibold">{round(t.calories)}</div>
            <div className="text-xs text-muted">Eaten</div>
          </div>
          <div>
            <div className="text-lg font-semibold text-brand">{remaining}</div>
            <div className="text-xs text-muted">Remaining</div>
          </div>
          <div>
            <div className="text-lg font-semibold">{cal}</div>
            <div className="text-xs text-muted">Goal</div>
          </div>
        </div>
      </section>

      {/* Macros */}
      <section className="card mb-4 space-y-3.5">
        <h2 className="text-sm font-semibold text-muted">Macros</h2>
        <Macro name="Protein" value={t.protein} goal={g?.protein ?? 0} unit="g" />
        <Macro name="Carbs" value={t.carbs} goal={g?.carbs ?? 0} unit="g" />
        <Macro name="Fat" value={t.fat} goal={g?.fat ?? 0} unit="g" />
        <Macro name="Fiber" value={t.fiber} goal={g?.fiber ?? 0} unit="g" />
        <Macro name="Added sugar" value={t.addedSugar} goal={g?.addedSugar ?? 0} unit="g" mode="limit" />
      </section>

      {/* Water */}
      <section className="card mb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted">Water</h2>
          <span className="text-sm">
            {mlToOz(day.water.total)} oz
            <span className="text-muted"> / {mlToOz(day.water.goal)} oz</span>
          </span>
        </div>
        <ProgressBar value={day.water.total} goal={day.water.goal} />

        {/* Glass icons */}
        {day.water.goal > 0 && (
          <div className="mt-2 flex gap-1 flex-wrap">
            {Array.from({ length: Math.round(day.water.goal / GLASS_ML) }).map((_, i) => (
              <span
                key={i}
                className={`text-lg transition-opacity ${i < glassCount(day.water.total) ? "opacity-100" : "opacity-20"}`}
              >
                🥛
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          {WATER_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              onClick={() => addWater(opt.ml)}
              className="flex flex-col items-center rounded-xl bg-surface-2 py-2.5 px-1 text-center active:bg-surface"
            >
              <span className="text-xl mb-0.5">{opt.icon}</span>
              <span className="text-xs font-medium leading-tight">{opt.label}</span>
              <span className="text-[10px] text-muted leading-tight">{opt.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Weekly weigh-in */}
      <section className="card mb-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-muted">Weekly weigh-in</h2>
          {weekWeight !== null && (
            <span className="text-sm font-semibold">{weekWeight} {profile?.weightUnit ?? "lb"}</span>
          )}
        </div>
        {weekWeight === null ? (
          <div className="flex gap-2">
            <input
              className="field flex-1"
              type="number"
              inputMode="decimal"
              placeholder={`Weight (${profile?.weightUnit ?? "lb"})`}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
            />
            <button className="btn-primary !px-4" disabled={savingWeight || !weightInput} onClick={saveWeight}>
              {savingWeight ? "…" : "Log"}
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted">Logged for this week ✓ — update on your next Monday check-in.</p>
        )}
      </section>

      {/* Goals */}
      <section className="card mb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted">Daily goals</h2>
          <Link href="/goals" className="text-sm text-brand">
            {day.goals.completed}/{day.goals.total} done
          </Link>
        </div>
        <ProgressBar value={day.goals.completed} goal={day.goals.total || 1} />
        {day.goals.total === 0 && <Empty>No goals yet — add some in the Goals tab.</Empty>}
      </section>

      {/* Sleep debt summary */}
      {sleep !== null && (
        <section className="card mb-4">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-muted">Sleep debt (14 days)</h2>
              {(sleep.loggedCount ?? 0) < 3 ? (
                <div className="mt-0.5 text-sm text-muted">
                  Log {3 - (sleep.loggedCount ?? 0)} more night{3 - (sleep.loggedCount ?? 0) !== 1 ? "s" : ""} to see your debt
                </div>
              ) : sleep.debtMin <= 0 ? (
                <div className="mt-0.5 text-lg font-bold text-green-400">No debt ✓</div>
              ) : (
                <div className="mt-0.5 text-lg font-bold" style={{ color: debtColor(sleep.debtMin) }}>
                  {fmtMins(sleep.debtMin)} behind
                </div>
              )}
              {(sleep.loggedCount ?? 0) >= 3 && (
                <div className="text-xs text-muted mt-0.5">
                  Avg {sleep.avgDurationMin > 0 ? fmtMins(sleep.avgDurationMin) : "—"} / night · target {fmtMins(sleep.targetMin)}
                </div>
              )}
              {(sleep as any).sparseData && (sleep.loggedCount ?? 0) >= 3 && (
                <div className="text-xs text-yellow-400 mt-1">
                  ⚠ Only {sleep.loggedCount} of 14 days logged — missing days filled with your average
                </div>
              )}
            </div>
            <Link href="/sleep" className="text-sm text-brand shrink-0 ml-3">View →</Link>
          </div>
        </section>
      )}

      {/* Quick actions */}
      <section className="grid grid-cols-2 gap-3">
        <Link href="/nutrition" className="btn-primary">+ Log food</Link>
        <Link href="/lifting" className="btn-ghost">+ Log lift</Link>
      </section>
    </Page>
  );
}

function fmtMins(min: number) {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}
function debtColor(min: number) {
  if (min < 60) return "#a3e635";
  if (min < 180) return "#facc15";
  if (min < 360) return "#fb923c";
  return "#f87171";
}

function Macro({ name, value, goal, unit, mode = "reach" }: {
  name: string; value: number; goal: number; unit: string; mode?: "reach" | "limit";
}) {
  const pct = goal > 0 ? Math.round((value / goal) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span>{name}</span>
        <span className="text-muted">{Math.round(value)}/{goal}{unit} · {pct}%</span>
      </div>
      <ProgressBar value={value} goal={goal} mode={mode} />
    </div>
  );
}
