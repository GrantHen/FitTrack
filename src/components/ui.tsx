"use client";
import { ReactNode, useEffect } from "react";
import { BottomNav } from "./BottomNav";
import { relativeLabel, addDays, todayStr } from "@/lib/dates";

// ---- Page scaffold: header + scroll area padded for the bottom nav ----------
export function Page({
  title,
  right,
  children,
}: {
  title: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <main className="mx-auto min-h-screen max-w-lg px-4 pb-28 pt-3">
        <header className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {right}
        </header>
        {children}
      </main>
      <BottomNav />
    </>
  );
}

// ---- Day stepper used by Nutrition / Goals / Lifting -----------------------
export function DateNav({
  date,
  onChange,
}: {
  date: string;
  onChange: (d: string) => void;
}) {
  const isToday = date === todayStr();
  return (
    <div className="mb-4 flex items-center justify-between rounded-2xl bg-surface border border-border px-2 py-1.5">
      <button className="px-3 py-2 text-muted" onClick={() => onChange(addDays(date, -1))} aria-label="Previous day">
        ‹
      </button>
      <button
        className="text-sm font-semibold"
        onClick={() => onChange(todayStr())}
        disabled={isToday}
      >
        {relativeLabel(date)}
      </button>
      <button
        className="px-3 py-2 text-muted disabled:opacity-30"
        onClick={() => onChange(addDays(date, 1))}
        disabled={isToday}
        aria-label="Next day"
      >
        ›
      </button>
    </div>
  );
}

// ---- Linear progress bar with color-coded status ---------------------------
// mode "reach": green as you approach/exceed goal.
// mode "limit": green while under, amber near, red over (e.g. added sugar).
export function ProgressBar({
  value,
  goal,
  mode = "reach",
}: {
  value: number;
  goal: number;
  mode?: "reach" | "limit";
}) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  const ratio = goal > 0 ? value / goal : 0;
  let color = "rgb(var(--brand))";
  if (mode === "reach") {
    color = ratio >= 1 ? "rgb(var(--good))" : "rgb(var(--brand))";
  } else {
    color =
      ratio > 1 ? "rgb(var(--bad))" : ratio > 0.85 ? "rgb(var(--warn))" : "rgb(var(--good))";
  }
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

// ---- Circular progress ring (SVG) ------------------------------------------
export function ProgressRing({
  value,
  goal,
  size = 168,
  stroke = 14,
  label,
  sublabel,
}: {
  value: number;
  goal: number;
  size?: number;
  stroke?: number;
  label?: ReactNode;
  sublabel?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = goal > 0 ? Math.min(1, value / goal) : 0;
  const offset = c * (1 - ratio);
  const over = goal > 0 && value > goal;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface-2))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={over ? "rgb(var(--good))" : "rgb(var(--brand))"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {label}
        {sublabel}
      </div>
    </div>
  );
}

// ---- Bottom sheet modal for quick entry forms ------------------------------
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        className="relative w-full max-w-lg animate-[slideUp_.2s_ease-out] rounded-t-2xl border-t border-border bg-surface p-4"
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-muted text-sm">
            Close
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
      <style>{`@keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`}</style>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-lg font-semibold">{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>;
}
