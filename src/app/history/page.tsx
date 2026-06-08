"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { DaySummary } from "@/lib/types";
import { relativeLabel, todayStr } from "@/lib/dates";
import { Page, ProgressBar, Sheet, Empty } from "@/components/ui";

export default function HistoryPage() {
  const [days, setDays] = useState<DaySummary[]>([]);
  const [range, setRange] = useState(30);
  const [showWeight, setShowWeight] = useState(false);

  const load = useCallback(() => {
    api
      .get<{ days: DaySummary[] }>(`/api/history?days=${range}`)
      .then((r) => setDays(r.days))
      .catch(() => {});
  }, [range]);
  useEffect(() => load(), [load]);

  const weights = days
    .filter((d) => d.bodyWeight != null)
    .map((d) => ({ date: d.date, w: d.bodyWeight as number }))
    .reverse();

  return (
    <Page
      title="History"
      right={
        <button onClick={() => setShowWeight(true)} className="text-sm text-brand">
          + Weight
        </button>
      }
    >
      {/* Range selector */}
      <div className="mb-4 flex gap-2">
        {[7, 30, 90].map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`flex-1 rounded-xl py-2 text-sm font-medium ${
              range === r ? "bg-brand text-black" : "bg-surface-2 text-muted"
            }`}
          >
            {r}d
          </button>
        ))}
      </div>

      {/* Body weight trend (simple bars — room for a real chart later) */}
      {weights.length > 1 && <WeightTrend points={weights} />}

      {/* Per-day rollups */}
      <section className="space-y-2">
        {days.length === 0 && <Empty>No history yet. Log a day to see it here.</Empty>}
        {days.map((d) => (
          <div key={d.date} className="card py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium">{relativeLabel(d.date)}</span>
              <span className="flex items-center gap-2 text-xs text-muted">
                {d.bodyWeight != null && <span>{d.bodyWeight} lb</span>}
                {d.hasWorkout && <span className="rounded-full bg-surface-2 px-2 py-0.5">🏋️ lift</span>}
                <span>{d.goalsCompleted}/{d.goalsTotal} goals</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span>Calories</span>
                  <span className="text-muted">
                    {Math.round(d.totalCalories)}/{d.goalCalories || "—"}
                  </span>
                </div>
                <ProgressBar value={d.totalCalories} goal={d.goalCalories || 1} />
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span>Protein</span>
                  <span className="text-muted">
                    {Math.round(d.totalProtein)}/{d.goalProtein || "—"}
                  </span>
                </div>
                <ProgressBar value={d.totalProtein} goal={d.goalProtein || 1} />
              </div>
            </div>
          </div>
        ))}
      </section>

      <WeightSheet open={showWeight} onClose={() => setShowWeight(false)} onSaved={() => { setShowWeight(false); load(); }} />
    </Page>
  );
}

function WeightTrend({ points }: { points: { date: string; w: number }[] }) {
  const min = Math.min(...points.map((p) => p.w));
  const max = Math.max(...points.map((p) => p.w));
  const span = max - min || 1;
  const first = points[0].w;
  const last = points[points.length - 1].w;
  const delta = last - first;
  return (
    <section className="card mb-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted">Body weight</h2>
        <span className="text-sm">
          {last} lb{" "}
          <span className={delta <= 0 ? "text-[rgb(var(--good))]" : "text-[rgb(var(--warn))]"}>
            {delta > 0 ? "+" : ""}{delta.toFixed(1)}
          </span>
        </span>
      </div>
      <div className="flex h-20 items-end gap-1">
        {points.map((p) => (
          <div
            key={p.date}
            className="flex-1 rounded-t bg-brand/70"
            style={{ height: `${20 + ((p.w - min) / span) * 80}%` }}
            title={`${p.date}: ${p.w} lb`}
          />
        ))}
      </div>
    </section>
  );
}

function WeightSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(todayStr());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setWeight("");
      setDate(todayStr());
    }
  }, [open]);

  async function save() {
    if (!weight) return;
    setBusy(true);
    try {
      await api.put("/api/bodyweight", { weight: Number(weight), date, unit: "lb" });
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Log body weight">
      <div className="space-y-3">
        <div>
          <label className="label">Date</label>
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Weight (lb)</label>
          <input
            className="field"
            type="number"
            inputMode="decimal"
            placeholder="182.0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save weight"}
        </button>
      </div>
    </Sheet>
  );
}
