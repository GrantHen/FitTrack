"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { UserProfile } from "@/lib/types";
import { Page } from "@/components/ui";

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
function cmToFtIn(cm: number | null): { ft: string; inches: string } {
  if (!cm) return { ft: "", inches: "0" };
  const totalIn = cm / 2.54;
  return { ft: String(Math.floor(totalIn / 12)), inches: String(Math.round(totalIn % 12)) };
}
function fmt12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [form, setForm] = useState({
    birthDate: "",
    heightFt: "",
    heightIn: "0",
    targetSleepMin: "510",
    weightUnit: "lb" as "lb" | "kg",
    ifEnabled: false,
    ifStart: "12:00",
    ifEnd: "20:00",
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<any>("/api/profile").then((p) => {
      setProfile(p);
      const { ft, inches } = cmToFtIn(p.heightCm);
      setForm({
        birthDate: p.birthDate ?? "",
        heightFt: ft,
        heightIn: inches,
        targetSleepMin: String(p.targetSleepMin),
        weightUnit: p.weightUnit ?? "lb",
        ifEnabled: p.ifEnabled ?? false,
        ifStart: p.ifStart ?? "12:00",
        ifEnd: p.ifEnd ?? "20:00",
      });
    }).catch(() => {});
  }, []);

  const liveAge = calcAge(form.birthDate || null);

  async function save() {
    setBusy(true);
    setSaved(false);
    setErr("");
    try {
      const ft = parseFloat(form.heightFt);
      const inches = parseFloat(form.heightIn) || 0;
      const heightCm = ft > 0 ? Math.round(ft * 30.48 + inches * 2.54) : null;

      const updated = await api.put<any>("/api/profile", {
        birthDate: form.birthDate || null,
        heightCm,
        targetSleepMin: Number(form.targetSleepMin),
        weightUnit: form.weightUnit,
        ifEnabled: form.ifEnabled,
        ifStart: form.ifStart,
        ifEnd: form.ifEnd,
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

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Page title="Profile">
      <div className="space-y-4">

        {/* Personal info */}
        <section className="card space-y-4">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Personal</h2>

          <div>
            <label className="label">Birthday</label>
            <input
              className="field w-full box-border"
              type="date"
              value={form.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => set("birthDate", e.target.value)}
            />
            {liveAge !== null && (
              <p className="mt-1 text-xs text-muted">
                Age <span className="text-foreground font-medium">{liveAge}</span>
                {" · "}NSF: <span className="text-brand">{sleepRec(liveAge)}</span>
              </p>
            )}
          </div>

          <div>
            <label className="label">Height</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  className="field w-full pr-8"
                  type="number"
                  inputMode="numeric"
                  placeholder="5"
                  min="3" max="8"
                  value={form.heightFt}
                  onChange={(e) => set("heightFt", e.target.value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">ft</span>
              </div>
              <div className="relative flex-1">
                <input
                  className="field w-full pr-8"
                  type="number"
                  inputMode="numeric"
                  placeholder="0"
                  min="0" max="11"
                  value={form.heightIn}
                  onChange={(e) => set("heightIn", e.target.value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">in</span>
              </div>
            </div>
          </div>

          <div>
            <label className="label">Weight unit</label>
            <div className="flex gap-2">
              {(["lb", "kg"] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => set("weightUnit", u)}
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

        {/* Intermittent fasting */}
        <section className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Intermittent fasting</h2>
            <button
              onClick={() => set("ifEnabled", !form.ifEnabled)}
              className={`relative h-6 w-11 rounded-full transition-colors ${form.ifEnabled ? "bg-brand" : "bg-surface-2"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${form.ifEnabled ? "left-5.5" : "left-0.5"}`} />
            </button>
          </div>

          {form.ifEnabled && (
            <div className="space-y-3">
              <div>
                <label className="label">Eating window opens</label>
                <input
                  className="field w-full"
                  type="time"
                  value={form.ifStart}
                  onChange={(e) => set("ifStart", e.target.value)}
                />
                <p className="mt-1 text-xs text-muted">{fmt12(form.ifStart)}</p>
              </div>
              <div>
                <label className="label">Eating window closes</label>
                <input
                  className="field w-full"
                  type="time"
                  value={form.ifEnd}
                  onChange={(e) => set("ifEnd", e.target.value)}
                />
                <p className="mt-1 text-xs text-muted">{fmt12(form.ifEnd)}</p>
              </div>
              <div className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
                Your eating window will be shown on the Today tab with a live countdown.
              </div>
            </div>
          )}

          {!form.ifEnabled && (
            <p className="text-xs text-muted">
              Enable to track a daily eating window (e.g. 16:8). Shows a live countdown on Today.
            </p>
          )}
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
              onChange={(e) => set("targetSleepMin", e.target.value)}
            />
            <div className="flex justify-between text-[10px] text-muted mt-0.5">
              <span>5 h</span><span>6 h</span><span>7 h</span><span>8 h</span><span>9 h</span><span>11 h</span>
            </div>
          </div>

          {profile?.suggestedSleepMin && Number(form.targetSleepMin) !== profile.suggestedSleepMin && (
            <button onClick={() => set("targetSleepMin", String(profile.suggestedSleepMin))} className="btn-ghost w-full text-sm">
              Use NSF suggestion ({fmtMins(profile.suggestedSleepMin)})
            </button>
          )}
        </section>

        {err && <p className="text-sm text-[rgb(var(--bad))]">{err}</p>}
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : saved ? "✓ Saved" : "Save profile"}
        </button>

        <section className="card">
          <h2 className="mb-3 text-sm font-semibold text-muted uppercase tracking-wide">Account</h2>
          {profile?.email === "grantscotthenderson@gmail.com" && (
            <a
              href="/admin"
              className="btn-ghost w-full text-sm mb-2 block text-center"
            >
              🔧 Admin panel
            </a>
          )}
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
