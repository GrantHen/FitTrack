"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { UserProfile } from "@/lib/types";
import { Page } from "@/components/ui";

// NSF recommendations by age — displayed as context next to sleep target
function sleepRec(age: number | null): string {
  if (age === null) return "";
  if (age < 18) return "8–10 h (ages 14–17)";
  if (age <= 25) return "8–10 h (ages 18–25)";
  if (age <= 64) return "7–9 h (ages 26–64)";
  return "7–8 h (ages 65+)";
}

function fmtMins(min: number) {
  return `${Math.floor(min / 60)}h ${(min % 60).toString().padStart(2, "0")}m`;
}

function calcAge(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  if (isNaN(b.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<(UserProfile & { suggestedSleepMin?: number }) | null>(null);
  const [form, setForm] = useState({
    birthDate: "",
    heightCm: "",
    targetSleepMin: "510",
    weightUnit: "lb" as "lb" | "kg",
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<UserProfile & { suggestedSleepMin: number }>("/api/profile").then((p) => {
      setProfile(p);
      setForm({
        birthDate: p.birthDate ?? "",
        heightCm: p.heightCm ? String(Math.round(p.heightCm)) : "",
        targetSleepMin: String(p.targetSleepMin),
        weightUnit: (p.weightUnit as "lb" | "kg") ?? "lb",
      });
    }).catch(() => {});
  }, []);

  // Auto-update suggested sleep when birthday changes
  const liveAge = calcAge(form.birthDate || null);
  const suggested = profile?.suggestedSleepMin ?? 510;

  async function save() {
    setBusy(true);
    setSaved(false);
    setErr("");
    try {
      const updated = await api.put<UserProfile & { suggestedSleepMin: number }>("/api/profile", {
        birthDate: form.birthDate || null,
        heightCm: form.heightCm ? Number(form.heightCm) : null,
        targetSleepMin: Number(form.targetSleepMin),
        weightUnit: form.weightUnit,
      });
      setProfile(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setErr(e.message ?? "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function useSuggested() {
    if (profile?.suggestedSleepMin) setForm((f) => ({ ...f, targetSleepMin: String(profile.suggestedSleepMin) }));
  }

  return (
    <Page title="Profile">
      <div className="space-y-4">

        {/* Personal info */}
        <section className="card space-y-4">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Personal</h2>

          <div>
            <label className="label">Birthday</label>
            <input
              className="field"
              type="date"
              value={form.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
            />
            {liveAge !== null && (
              <p className="mt-1 text-xs text-muted">
                Age: <span className="text-foreground font-medium">{liveAge}</span>
                {" — "}NSF recommends <span className="text-brand">{sleepRec(liveAge)}</span>
              </p>
            )}
          </div>

          <div>
            <label className="label">Height (cm)</label>
            <input
              className="field"
              type="number"
              inputMode="numeric"
              placeholder="e.g. 180"
              value={form.heightCm}
              onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Weight unit</label>
            <div className="flex gap-2">
              {(["lb", "kg"] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setForm({ ...form, weightUnit: u })}
                  className={`flex-1 rounded-xl border py-2 text-sm font-medium transition-colors ${
                    form.weightUnit === u
                      ? "border-brand bg-brand text-black"
                      : "border-surface-2 bg-surface-2 text-muted"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Sleep goal */}
        <section className="card space-y-4">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Sleep target</h2>

          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label className="label mb-0">Nightly target</label>
              <span className="text-sm font-semibold text-brand">{fmtMins(Number(form.targetSleepMin) || 510)}</span>
            </div>
            <input
              className="w-full accent-brand"
              type="range"
              min={300}
              max={660}
              step={15}
              value={form.targetSleepMin}
              onChange={(e) => setForm({ ...form, targetSleepMin: e.target.value })}
            />
            <div className="flex justify-between text-[10px] text-muted mt-0.5">
              <span>5 h</span><span>6 h</span><span>7 h</span><span>8 h</span><span>9 h</span><span>11 h</span>
            </div>
          </div>

          {profile?.suggestedSleepMin && Number(form.targetSleepMin) !== profile.suggestedSleepMin && (
            <button
              onClick={useSuggested}
              className="btn-ghost w-full text-sm"
            >
              Use NSF suggestion ({fmtMins(profile.suggestedSleepMin)})
            </button>
          )}

          <div className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted leading-relaxed">
            <strong className="text-foreground">Why this matters:</strong> Your target is used to calculate
            14-day sleep debt on the Sleep page. The NSF recommends 8–10 h for ages 18–25.
            Most adults need a consistent target to accurately track debt.
          </div>
        </section>

        {/* Save */}
        {err && <p className="text-sm text-[rgb(var(--bad))]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : saved ? "✓ Saved" : "Save profile"}
        </button>

        {/* Account */}
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold text-muted uppercase tracking-wide">Account</h2>
          <button
            className="btn-ghost w-full text-sm"
            onClick={async () => {
              await api.post("/api/auth/logout", {});
              window.location.href = "/login";
            }}
          >
            Sign out
          </button>
        </section>

      </div>
    </Page>
  );
}
