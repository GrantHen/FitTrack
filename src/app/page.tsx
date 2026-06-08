"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { DayData, SleepDebt } from "@/lib/types";
import { todayStr, prettyDate } from "@/lib/dates";
import { Page, ProgressRing, ProgressBar, Empty } from "@/components/ui";

const round = (n: number) => Math.round(n);

export default function TodayPage() {
  const [day, setDay] = useState<DayData | null>(null);
  const [sleep, setSleep] = useState<SleepDebt | null>(null);
  const date = todayStr();

  const load = useCallback(() => {
    api.get<DayData>(`/api/day?date=${date}`).then(setDay).catch(() => {});
    api.get<SleepDebt>("/api/sleep/debt").then(setSleep).catch(() => {});
  }, [date]);

  useEffect(() => load(), [load]);

  async function addWater() {
    await api.post("/api/water", { amountMl: 250, date });
    load();
  }

  if (!day) return <Page title="Today">{null}</Page>;

  const g = day.nutrition.goals;
  const t = day.nutrition.totals;
  const cal = g?.calories ?? 0;
  const remaining = Math.max(0, cal - t.calories);

  return (
    <Page title="Today" right={<span className="text-sm text-muted">{prettyDate(date)}</span>}>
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
            {(day.water.total / 1000).toFixed(2)}L
            <span className="text-muted"> / {(day.water.goal / 1000).toFixed(1)}L</span>
          </span>
        </div>
        <ProgressBar value={day.water.total} goal={day.water.goal} />
        <button onClick={addWater} className="btn-ghost mt-3 w-full">
          + Add 250 ml
        </button>
      </section>

      {/* Goals */}
      <section className="card mb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted">Daily goals</h2>
          <Link href="/goals" className="text-sm text-brand">
            {day.goals.completed}/{day.goals.total} done
          </Link>
        </div>
        <ProgressBar
          value={day.goals.completed}
          goal={day.goals.total || 1}
        />
        {day.goals.total === 0 && <Empty>No goals yet — add some in the Goals tab.</Empty>}
      </section>

      {/* Sleep debt summary */}
      {sleep !== null && (
        <section className="card mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-muted">Sleep debt (14 days)</h2>
              {sleep.debtMin <= 0 ? (
                <div className="mt-0.5 text-lg font-bold text-green-400">No debt ✓</div>
              ) : (
                <div className="mt-0.5 text-lg font-bold" style={{ color: debtColor(sleep.debtMin) }}>
                  {fmtMins(sleep.debtMin)} behind
                </div>
              )}
              <div className="text-xs text-muted mt-0.5">
                Avg {sleep.avgDurationMin > 0 ? fmtMins(sleep.avgDurationMin) : "—"} / night · target {fmtMins(sleep.targetMin)}
              </div>
            </div>
            <Link href="/sleep" className="text-sm text-brand shrink-0 ml-3">
              View →
            </Link>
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

function Macro({
  name,
  value,
  goal,
  unit,
  mode = "reach",
}: {
  name: string;
  value: number;
  goal: number;
  unit: string;
  mode?: "reach" | "limit";
}) {
  const pct = goal > 0 ? Math.round((value / goal) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span>{name}</span>
        <span className="text-muted">
          {Math.round(value)}/{goal}
          {unit} · {pct}%
        </span>
      </div>
      <ProgressBar value={value} goal={goal} mode={mode} />
    </div>
  );
}
