"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { SleepDebt, SleepEntry } from "@/lib/types";
import { todayStr, addDays } from "@/lib/dates";
import { Page, Sheet } from "@/components/ui";

// ─── helpers ─────────────────────────────────────────────────────────────────

function fmtMins(min: number) {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function qualityLabel(q: number) {
  return ["", "Terrible", "Poor", "Fair", "Good", "Great"][q] ?? "";
}
function qualityColor(q: number) {
  if (q >= 4) return "text-green-400";
  if (q === 3) return "text-yellow-400";
  return "text-red-400";
}

function debtLabel(min: number): { label: string; color: string; desc: string } {
  if (min <= 0)
    return { label: "No debt", color: "#4ade80", desc: "You're fully caught up. Great work." };
  if (min < 60)
    return { label: "Minimal", color: "#a3e635", desc: "Less than 1 hour behind — barely noticeable." };
  if (min < 180)
    return { label: "Mild", color: "#facc15", desc: "1–3 hours behind. Minor focus and mood effects." };
  if (min < 360)
    return { label: "Moderate", color: "#fb923c", desc: "3–6 hours behind. Reaction time, memory, and immune function are meaningfully impaired." };
  if (min < 840)
    return { label: "Severe", color: "#f87171", desc: "Equivalent to missing ~1 full night. Significant cognitive and metabolic impact." };
  return { label: "Critical", color: "#dc2626", desc: "Your body is running on fumes. Prioritise sleep immediately." };
}

// ─── Arc gauge ────────────────────────────────────────────────────────────────
// 200° arc, centred at bottom of the SVG.

const R = 80;
const CX = 110;
const CY = 105;
const ARC_DEG = 200;
const START_DEG = 180 + (360 - ARC_DEG) / 2; // 260° (starts bottom-left, sweeps clockwise)

function polarToXY(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, sweepDeg: number) {
  const s = polarToXY(cx, cy, r, startDeg);
  const e = polarToXY(cx, cy, r, startDeg + sweepDeg);
  const large = sweepDeg > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

function DebtGauge({ debtMin, targetMin }: { debtMin: number; targetMin: number }) {
  const maxDebt = targetMin * 7; // 7× target = worst case (full week of 0 sleep)
  const pct = Math.min(debtMin / maxDebt, 1);
  const fillSweep = pct * ARC_DEG;
  const info = debtLabel(debtMin);

  const trackPath = arcPath(CX, CY, R, START_DEG, ARC_DEG);
  const fillPath = arcPath(CX, CY, R, START_DEG, fillSweep);

  return (
    <div className="flex flex-col items-center">
      <svg width={220} height={160} viewBox="0 0 220 160">
        {/* track */}
        <path d={trackPath} fill="none" stroke="rgb(var(--surface-2))" strokeWidth={14} strokeLinecap="round" />
        {/* fill */}
        {fillSweep > 0 && (
          <path d={fillPath} fill="none" stroke={info.color} strokeWidth={14} strokeLinecap="round" />
        )}
        {/* centre label */}
        <text x={CX} y={CY - 12} textAnchor="middle" fontSize={22} fontWeight={700} fill="white">
          {debtMin <= 0 ? "✓" : fmtMins(debtMin)}
        </text>
        <text x={CX} y={CY + 10} textAnchor="middle" fontSize={11} fill={info.color} fontWeight={600}>
          {info.label}
        </text>
        <text x={CX} y={CY + 26} textAnchor="middle" fontSize={10} fill="rgb(var(--muted))">
          14-day debt
        </text>
      </svg>
      <p className="mt-1 max-w-xs text-center text-sm text-muted">{info.desc}</p>
    </div>
  );
}

// ─── 14-night bar chart ───────────────────────────────────────────────────────

function SleepBars({
  entries,
  targetMin,
}: {
  entries: SleepDebt["entries"];
  targetMin: number;
}) {
  const maxBar = Math.max(targetMin * 1.3, ...entries.map((e) => e.durationMin));

  return (
    <div className="space-y-1.5">
      {[...entries].reverse().map((e) => {
        const hasData = e.durationMin > 0;
        const pct = hasData ? Math.min(e.durationMin / maxBar, 1) : 0;
        const targetPct = targetMin / maxBar;
        const surplus = e.deficitMin < 0;
        const barColor = !hasData
          ? "bg-surface-2"
          : surplus
          ? "bg-green-500"
          : e.deficitMin < 60
          ? "bg-brand"
          : e.deficitMin < 120
          ? "bg-yellow-400"
          : "bg-red-400";

        const dayLabel = new Date(e.date + "T12:00:00").toLocaleDateString("en-US", {
          weekday: "short",
          month: "numeric",
          day: "numeric",
        });

        return (
          <div key={e.date} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-muted">{dayLabel}</span>
            <div className="relative flex-1 h-4 rounded-full bg-surface-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${barColor}`}
                style={{ width: `${pct * 100}%` }}
              />
              {/* target marker */}
              <div
                className="absolute top-0 bottom-0 w-px bg-muted/60"
                style={{ left: `${targetPct * 100}%` }}
              />
            </div>
            <span className="w-14 shrink-0 text-right text-muted">
              {hasData ? fmtMins(e.durationMin) : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Log sleep sheet ──────────────────────────────────────────────────────────

function LogSleepSheet({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: SleepEntry | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(todayStr());
  const [bedtime, setBedtime] = useState("22:30");
  const [wakeTime, setWakeTime] = useState("07:00");
  const [quality, setQuality] = useState(3);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (editing) {
      setDate(editing.date);
      setBedtime(editing.bedtime);
      setWakeTime(editing.wakeTime);
      setQuality(editing.quality);
      setNotes(editing.notes ?? "");
    } else if (open) {
      setDate(todayStr());
      setBedtime("22:30");
      setWakeTime("07:00");
      setQuality(3);
      setNotes("");
    }
    setErr("");
  }, [editing, open]);

  // Preview duration
  function preview() {
    try {
      const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
      let b = toMin(bedtime), w = toMin(wakeTime);
      if (w <= b) w += 1440;
      const d = w - b;
      return `${Math.floor(d / 60)}h ${d % 60}m`;
    } catch { return ""; }
  }

  async function save() {
    setBusy(true);
    setErr("");
    try {
      const payload = { date, bedtime, wakeTime, quality, notes: notes || null };
      if (editing) await api.patch(`/api/sleep/${editing.id}`, payload);
      else await api.post("/api/sleep", payload);
      onSaved();
    } catch (e: any) {
      setErr(e.message ?? "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const dur = preview();

  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Edit sleep" : "Log last night's sleep"}>
      <div className="space-y-4">
        {/* Date */}
        <div>
          <label className="label">Morning of (wake-up date)</label>
          <input
            className="field"
            type="date"
            value={date}
            max={todayStr()}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        {/* Times */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Bedtime</label>
            <input
              className="field"
              type="time"
              value={bedtime}
              onChange={(e) => setBedtime(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Wake time</label>
            <input
              className="field"
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
            />
          </div>
        </div>
        {dur && (
          <p className="text-center text-sm text-brand font-semibold">{dur} sleep</p>
        )}

        {/* Quality */}
        <div>
          <label className="label">Sleep quality</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((q) => (
              <button
                key={q}
                onClick={() => setQuality(q)}
                className={`flex-1 rounded-xl border py-2 text-sm font-medium transition-colors ${
                  quality === q
                    ? "border-brand bg-brand text-black"
                    : "border-surface-2 bg-surface-2 text-muted"
                }`}
              >
                {["😴", "😕", "😐", "😊", "🌟"][q - 1]}
              </button>
            ))}
          </div>
          <p className="mt-1 text-center text-xs text-muted">{qualityLabel(quality)}</p>
        </div>

        {/* Notes */}
        <div>
          <label className="label">Notes (optional)</label>
          <input
            className="field"
            placeholder="e.g. Woke up twice, vivid dreams…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {err && <p className="text-xs text-[rgb(var(--bad))]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : editing ? "Save changes" : "Log sleep"}
        </button>
      </div>
    </Sheet>
  );
}

// ─── Science card ─────────────────────────────────────────────────────────────

function ScienceCard({ targetMin }: { targetMin: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card">
      <button
        className="flex w-full items-center justify-between"
        onClick={() => setOpen((p) => !p)}
      >
        <span className="text-sm font-semibold">📚 How sleep debt is calculated</span>
        <span className="text-muted">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2 text-xs text-muted leading-relaxed">
          <p>
            <strong className="text-foreground">Model:</strong> Walker (2017) &amp; Van Dongen et al. (2003) 14-day rolling deficit.
            Each night's debt = your sleep target ({fmtMins(targetMin)}) minus actual sleep.
            The 14-day sum is your total debt — surplus nights can offset deficit nights.
          </p>
          <p>
            <strong className="text-foreground">Why it matters:</strong> After just two weeks at 6 h/night,
            cognitive performance drops to the same level as two fully sleepless nights (Van Dongen 2003).
            Most people don't notice because the decline is gradual.
          </p>
          <p>
            <strong className="text-foreground">Recovery:</strong> Sleep debt doesn't erase overnight.
            Research suggests ~4–5 nights of extended sleep to meaningfully recover from a week of mild restriction.
            You can only "bank" about 1–1.5 extra hours per night beyond your target.
          </p>
          <p>
            <strong className="text-foreground">Your target ({fmtMins(targetMin)}):</strong> Set in Profile.
            NSF recommends 8–10 h for ages 18–25; default is 8.5 h (midpoint).
            Adjust to match your personal feel-good amount.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SleepPage() {
  const [debt, setDebt] = useState<(SleepDebt & { loggedCount?: number }) | null>(null);
  const [entries, setEntries] = useState<SleepEntry[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [editing, setEditing] = useState<SleepEntry | null>(null);

  const load = useCallback(() => {
    api.get<SleepDebt>("/api/sleep/debt").then(setDebt).catch(() => {});
    api.get<SleepEntry[]>("/api/sleep?days=14").then(setEntries).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  async function del(id: string) {
    await api.del(`/api/sleep/${id}`);
    load();
  }

  const targetMin = debt?.targetMin ?? 510;

  return (
    <Page title="Sleep" right={
      <button onClick={() => setShowLog(true)} className="text-sm text-brand">
        + Log sleep
      </button>
    }>

      {/* Debt gauge */}
      <section className="card mb-4 flex flex-col items-center py-5">
        {debt ? (
          <>
            {(debt.loggedCount ?? 0) < 3 ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <div className="text-4xl">🌙</div>
                <p className="text-base font-semibold">Not enough data yet</p>
                <p className="text-sm text-muted max-w-xs">
                  Log at least <strong>{3 - (debt.loggedCount ?? 0)}</strong> more night{3 - (debt.loggedCount ?? 0) !== 1 ? "s" : ""} to see your 14-day sleep debt score.
                </p>
                <p className="text-xs text-muted">
                  {debt.loggedCount ?? 0}/3 nights logged so far
                </p>
              </div>
            ) : (
              <>
                <DebtGauge debtMin={debt.debtMin} targetMin={targetMin} />
                <div className="mt-4 flex gap-6 text-center">
                  <div>
                    <div className="text-lg font-bold">{debt.avgDurationMin > 0 ? fmtMins(debt.avgDurationMin) : "—"}</div>
                    <div className="text-xs text-muted">Avg / night</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold">{fmtMins(targetMin)}</div>
                    <div className="text-xs text-muted">Your target</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold">
                      {debt.entries.filter((e) => e.durationMin > 0).length}/14
                    </div>
                    <div className="text-xs text-muted">Nights logged</div>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="py-8 text-muted text-sm">Loading…</div>
        )}
      </section>

      {/* 14-night history bars */}
      {debt && (
        <section className="card mb-4">
          <h2 className="mb-3 text-sm font-semibold text-muted">Last 14 nights</h2>
          <SleepBars entries={debt.entries} targetMin={targetMin} />
          <div className="mt-2 flex gap-3 text-[10px] text-muted">
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-2 rounded bg-green-500" /> Surplus</span>
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-2 rounded bg-brand" /> On target</span>
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-2 rounded bg-yellow-400" /> Mild short</span>
            <span className="flex items-center gap-1"><span className="inline-block w-3 h-2 rounded bg-red-400" /> Short</span>
          </div>
        </section>
      )}

      {/* Recent log */}
      <section className="mb-4 space-y-2">
        <h2 className="text-sm font-semibold text-muted">Logged entries</h2>
        {entries.length === 0 && (
          <div className="rounded-2xl border border-border px-4 py-6 text-center text-sm text-muted">
            No sleep logged yet. Hit "+ Log sleep" to start.
          </div>
        )}
        {entries.map((e) => (
          <div key={e.id} className="card flex items-center justify-between py-3">
            <div>
              <div className="font-medium">{new Date(e.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div>
              <div className="text-xs text-muted">
                {e.bedtime} → {e.wakeTime} · {fmtMins(e.durationMin)}
                {e.quality > 0 && (
                  <span className={`ml-2 ${qualityColor(e.quality)}`}>
                    {qualityLabel(e.quality)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-3 text-sm">
              <button className="text-brand" onClick={() => { setEditing(e); setShowLog(true); }}>Edit</button>
              <button className="text-muted" onClick={() => del(e.id)}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      {/* Science card */}
      <ScienceCard targetMin={targetMin} />

      <LogSleepSheet
        open={showLog}
        editing={editing}
        onClose={() => { setShowLog(false); setEditing(null); }}
        onSaved={() => { setShowLog(false); setEditing(null); load(); }}
      />
    </Page>
  );
}
