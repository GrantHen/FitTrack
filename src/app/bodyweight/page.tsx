"use client";
import { useEffect, useState, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from "recharts";
import { api } from "@/lib/client";
import { Page, Empty } from "@/components/ui";
import { todayStr } from "@/lib/dates";

interface Entry {
  date: string;
  weight: number;
  unit: string;
}

type Range = "1M" | "3M" | "6M" | "1Y" | "All";

const RANGES: { label: Range; days: number | null }[] = [
  { label: "1M",  days: 30 },
  { label: "3M",  days: 90 },
  { label: "6M",  days: 180 },
  { label: "1Y",  days: 365 },
  { label: "All", days: null },
];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function fmtDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function fmtDateFull(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function BodyweightPage() {
  const [entries, setEntries]   = useState<Entry[]>([]);
  const [range, setRange]       = useState<Range>("3M");
  const [profile, setProfile]   = useState<any>(null);
  const [weightInput, setWeightInput] = useState("");
  const [saving, setSaving]     = useState(false);
  const [todayEntry, setTodayEntry] = useState<Entry | null>(null);
  const today = todayStr();

  const loadData = useCallback(async () => {
    const selectedRange = RANGES.find((r) => r.label === range)!;
    const start = selectedRange.days ? daysAgo(selectedRange.days) : "2020-01-01";
    const [all, tod, prof] = await Promise.all([
      api.get<Entry[]>(`/api/bodyweight?start=${start}&end=${today}`),
      api.get<Entry | null>(`/api/bodyweight?date=${today}`),
      api.get<any>("/api/profile"),
    ]);
    setEntries(all);
    setTodayEntry(tod);
    setProfile(prof);
  }, [range, today]);

  useEffect(() => { loadData(); }, [loadData]);

  async function logWeight() {
    if (!weightInput) return;
    setSaving(true);
    try {
      await api.post("/api/bodyweight", {
        weight: Number(weightInput),
        unit: profile?.weightUnit ?? "lb",
        date: today,
      });
      setWeightInput("");
      loadData();
    } finally { setSaving(false); }
  }

  const unit = profile?.weightUnit ?? "lb";
  const chartData = entries.map((e) => ({ date: e.date, weight: e.weight, label: fmtDate(e.date) }));

  const minW = entries.length ? Math.floor(Math.min(...entries.map((e) => e.weight)) - 2) : 0;
  const maxW = entries.length ? Math.ceil(Math.max(...entries.map((e) => e.weight)) + 2) : 0;

  // Stats
  const first  = entries[0];
  const last   = entries[entries.length - 1];
  const change = first && last ? (last.weight - first.weight) : null;
  const avg    = entries.length
    ? Math.round((entries.reduce((s, e) => s + e.weight, 0) / entries.length) * 10) / 10
    : null;

  return (
    <Page title="Body Weight">
      {/* Log today's weight */}
      <section className="card mb-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-muted">
            {todayEntry ? `Today's weight` : "Log today's weight"}
          </h2>
          {todayEntry && (
            <span className="font-bold text-lg">{todayEntry.weight} {unit}</span>
          )}
        </div>
        {todayEntry ? (
          <p className="text-xs text-muted">Update below to change today's entry.</p>
        ) : null}
        <div className="flex gap-2 mt-2">
          <input
            className="field flex-1"
            type="number"
            inputMode="decimal"
            placeholder={`Weight (${unit})`}
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
          />
          <button
            className="btn-primary !px-4"
            disabled={saving || !weightInput}
            onClick={logWeight}
          >
            {saving ? "…" : todayEntry ? "Update" : "Log"}
          </button>
        </div>
      </section>

      {/* Range selector */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
        {RANGES.map(({ label }) => (
          <button
            key={label}
            onClick={() => setRange(label)}
            className={`rounded-xl px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              range === label ? "bg-brand text-black" : "bg-surface-2 text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Chart */}
      <section className="card mb-4">
        {entries.length < 2 ? (
          <Empty>Log at least 2 weights to see your trend.</Empty>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#6b7280" }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={[minW, maxW]}
                  tick={{ fontSize: 10, fill: "#6b7280" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1a1d24",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "12px",
                    fontSize: "13px",
                  }}
                  labelFormatter={(label, payload) => {
                    const entry = payload?.[0]?.payload;
                    return entry ? fmtDateFull(entry.date) : label;
                  }}
                  formatter={(value: any) => [`${value} ${unit}`, "Weight"]}
                />
                {avg !== null && (
                  <ReferenceLine
                    y={avg}
                    stroke="rgba(250,204,21,0.4)"
                    strokeDasharray="4 4"
                    label={{ value: `avg ${avg}`, position: "right", fontSize: 9, fill: "#facc15" }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#c8fb50"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#c8fb50", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>

            {/* Stats row */}
            {change !== null && (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center border-t border-surface-2 pt-3">
                <div>
                  <div className="font-bold">{first.weight} {unit}</div>
                  <div className="text-xs text-muted">Start</div>
                </div>
                <div>
                  <div className={`font-bold ${change < 0 ? "text-green-400" : change > 0 ? "text-red-400" : "text-muted"}`}>
                    {change > 0 ? "+" : ""}{Math.round(change * 10) / 10} {unit}
                  </div>
                  <div className="text-xs text-muted">Change</div>
                </div>
                <div>
                  <div className="font-bold">{last.weight} {unit}</div>
                  <div className="text-xs text-muted">Latest</div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Entry history */}
      {entries.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted px-1">History</h2>
          {[...entries].reverse().slice(0, 30).map((e) => (
            <div key={e.date} className="card flex items-center justify-between py-3">
              <span className="text-sm text-muted">{fmtDateFull(e.date)}</span>
              <span className="font-semibold">{e.weight} {e.unit}</span>
            </div>
          ))}
        </section>
      )}
    </Page>
  );
}
