"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import {
  calcMacros, ACTIVITY_LABELS, GOAL_LABELS,
  ActivityLevel, FitnessGoal,
} from "@/lib/macros";

// ─── helpers ─────────────────────────────────────────────────────────────────

function calcAge(birth: string): number | null {
  if (!birth) return null;
  const b = new Date(birth);
  if (isNaN(b.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - b.getFullYear();
  if (today.getMonth() - b.getMonth() < 0 ||
     (today.getMonth() - b.getMonth() === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

function toKg(val: number, unit: "lb" | "kg") {
  return unit === "lb" ? val * 0.453592 : val;
}

// ─── Step state ───────────────────────────────────────────────────────────────

interface Form {
  // Step 1 — Account
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  // Step 2 — Body
  birthDate: string;
  sex: "male" | "female" | "";
  heightFt: string;
  heightIn: string;
  weight: string;
  weightUnit: "lb" | "kg";
  // Step 3 — Activity & goal
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
}

const initial: Form = {
  name: "", email: "", password: "", confirmPassword: "",
  birthDate: "", sex: "", heightFt: "", heightIn: "0", weight: "", weightUnit: "lb",
  activityLevel: "moderate", fitnessGoal: "maintain",
};

function toHeightCm(ft: string, inches: string): number | null {
  const f = parseFloat(ft);
  const i = parseFloat(inches) || 0;
  if (!f || f < 3 || f > 8) return null;
  return Math.round(f * 30.48 + i * 2.54);
}

const STEPS = ["Account", "Body stats", "Goals"];

// ─── Macro preview ────────────────────────────────────────────────────────────

function MacroPreview({ form }: { form: Form }) {
  const age = calcAge(form.birthDate);
  const wt = parseFloat(form.weight);
  const ht = toHeightCm(form.heightFt, form.heightIn);

  if (!age || !wt || !ht || !form.sex) {
    return (
      <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">
        Complete your body stats to see personalised macro targets.
      </div>
    );
  }

  const m = calcMacros(toKg(wt, form.weightUnit), ht, age, form.sex as "male" | "female",
                        form.activityLevel, form.fitnessGoal);

  const rows = [
    { label: "BMR",         val: `${m.bmr} kcal`,    note: "calories at complete rest" },
    { label: "TDEE",        val: `${m.tdee} kcal`,   note: "total daily energy expenditure" },
    { label: "Daily goal",  val: `${m.calories} kcal`, note: GOAL_LABELS[form.fitnessGoal].desc, highlight: true },
    { label: "Protein",     val: `${m.protein} g`,   note: "1.8 g/kg (2.0 g/kg on cut)" },
    { label: "Carbs",       val: `${m.carbs} g`,     note: "" },
    { label: "Fat",         val: `${m.fat} g`,       note: "25% of calories" },
    { label: "Fiber",       val: `${m.fiber} g`,     note: "14 g per 1,000 kcal" },
    { label: "Water",       val: `${(m.water / 1000).toFixed(1)} L`, note: "35 ml/kg body weight" },
    { label: "Added sugar", val: `< ${m.addedSugar} g`, note: "WHO: < 10% of energy" },
  ];

  return (
    <div className="rounded-xl bg-surface-2 p-4 space-y-2">
      <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
        Your personalised targets (Mifflin-St Jeor · {ACTIVITY_LABELS[form.activityLevel].split(" — ")[0]})
      </p>
      {rows.map((r) => (
        <div key={r.label} className={`flex items-baseline justify-between text-sm ${r.highlight ? "text-brand font-bold" : ""}`}>
          <span className={r.highlight ? "" : "text-muted"}>{r.label}</span>
          <span>
            {r.val}
            {r.note && <span className="ml-2 text-[10px] text-muted font-normal">{r.note}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SignupPage() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // ── Validation per step ────────────────────────────────────────────────────
  function validateStep(): string {
    if (step === 0) {
      if (!form.name.trim()) return "Name is required";
      if (!form.email.trim() || !form.email.includes("@")) return "Valid email is required";
      if (form.password.length < 8) return "Password must be at least 8 characters";
      if (form.password !== form.confirmPassword) return "Passwords don't match";
    }
    if (step === 1) {
      if (!form.birthDate) return "Birthday is required";
      const age = calcAge(form.birthDate);
      if (!age || age < 13 || age > 100) return "Enter a valid birthday";
      if (!form.sex) return "Please select a biological sex";
      if (!form.heightFt || Number(form.heightFt) < 3 || Number(form.heightFt) > 8)
        return "Enter a valid height";
      if (!form.weight || Number(form.weight) <= 0) return "Enter your weight";
    }
    return "";
  }

  function next() {
    const err = validateStep();
    if (err) { setError(err); return; }
    setError("");
    setStep((s) => s + 1);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api.post("/api/auth/signup", {
        name:          form.name.trim(),
        email:         form.email.trim().toLowerCase(),
        password:      form.password,
        birthDate:     form.birthDate,
        sex:           form.sex || null,
        heightCm:      toHeightCm(form.heightFt, form.heightIn),
        weightKg:      form.weight ? toKg(Number(form.weight), form.weightUnit) : null,
        weightUnit:    form.weightUnit,
        activityLevel: form.activityLevel,
        fitnessGoal:   form.fitnessGoal,
      });
      window.location.href = "/";
    } catch (e: any) {
      setError(e.message ?? "Signup failed");
    } finally {
      setBusy(false);
    }
  }

  // ── Shared field helper ────────────────────────────────────────────────────
  const field = (
    label: string,
    key: keyof Form,
    type = "text",
    placeholder = "",
    extra?: React.InputHTMLAttributes<HTMLInputElement>
  ) => (
    <div>
      <label className="label">{label}</label>
      <input
        className="field"
        type={type}
        placeholder={placeholder}
        value={(form as any)[key]}
        onChange={(e) => set(key, e.target.value)}
        {...extra}
      />
    </div>
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-10">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-2xl font-black text-black">
          FT
        </div>
        <h1 className="text-2xl font-bold">Create account</h1>
        <p className="text-sm text-muted">FitTrack</p>
      </div>

      {/* Step indicator */}
      <div className="mb-6 flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div className={`h-1.5 w-full rounded-full transition-colors ${i <= step ? "bg-brand" : "bg-surface-2"}`} />
            <span className={`text-[10px] ${i === step ? "text-brand font-semibold" : "text-muted"}`}>{label}</span>
          </div>
        ))}
      </div>

      {/* ── Step 0: Account ─────────────────────────────────────────────────── */}
      {step === 0 && (
        <div className="space-y-3">
          {field("Full name", "name", "text", "Your name")}
          {field("Email", "email", "email", "you@example.com")}
          {field("Password", "password", "password", "8+ characters")}
          {field("Confirm password", "confirmPassword", "password", "Same as above")}
        </div>
      )}

      {/* ── Step 1: Body stats ───────────────────────────────────────────────── */}
      {step === 1 && (
        <div className="space-y-4">
          {field("Birthday", "birthDate", "date", "", { max: new Date().toISOString().slice(0, 10) })}

          <div>
            <label className="label">Biological sex <span className="text-muted font-normal">(for BMR calculation)</span></label>
            <div className="flex gap-2">
              {(["male", "female"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => set("sex", s)}
                  className={`flex-1 rounded-xl border py-2.5 text-sm font-medium capitalize transition-colors ${
                    form.sex === s ? "border-brand bg-brand text-black" : "border-surface-2 bg-surface-2 text-muted"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Height</label>
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <input
                  className="field pr-8"
                  type="number"
                  inputMode="numeric"
                  placeholder="5"
                  min="3" max="8"
                  value={form.heightFt}
                  onChange={(e) => set("heightFt", e.target.value)}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted pointer-events-none">ft</span>
              </div>
              <div className="flex-1 relative">
                <input
                  className="field pr-8"
                  type="number"
                  inputMode="numeric"
                  placeholder="0"
                  min="0" max="11"
                  value={form.heightIn}
                  onChange={(e) => set("heightIn", e.target.value)}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted pointer-events-none">in</span>
              </div>
            </div>
          </div>

          <div>
            <label className="label">Weight</label>
            <div className="flex gap-2">
              <input
                className="field flex-1"
                type="number"
                inputMode="decimal"
                placeholder={form.weightUnit === "lb" ? "e.g. 175" : "e.g. 80"}
                value={form.weight}
                onChange={(e) => set("weight", e.target.value)}
              />
              <div className="flex rounded-xl border border-surface-2 overflow-hidden">
                {(["lb", "kg"] as const).map((u) => (
                  <button
                    key={u}
                    onClick={() => set("weightUnit", u)}
                    className={`px-4 py-2 text-sm font-medium transition-colors ${
                      form.weightUnit === u ? "bg-brand text-black" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
            Used to calculate your BMR and personalised calorie/macro targets.
            Your data stays on this server — never shared anywhere.
          </div>
        </div>
      )}

      {/* ── Step 2: Activity & Goals ─────────────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <label className="label">Activity level</label>
            <div className="space-y-2">
              {(Object.entries(ACTIVITY_LABELS) as [ActivityLevel, string][]).map(([key, label]) => {
                const [title, desc] = label.split(" — ");
                return (
                  <button
                    key={key}
                    onClick={() => set("activityLevel", key)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      form.activityLevel === key
                        ? "border-brand bg-brand/10 text-foreground"
                        : "border-surface-2 bg-surface-2 text-muted"
                    }`}
                  >
                    <div className="text-sm font-medium">{title}</div>
                    {desc && <div className="text-xs text-muted mt-0.5">{desc}</div>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label">Primary goal</label>
            <div className="space-y-2">
              {(Object.entries(GOAL_LABELS) as [FitnessGoal, { label: string; desc: string }][]).map(([key, { label, desc }]) => (
                <button
                  key={key}
                  onClick={() => set("fitnessGoal", key)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    form.fitnessGoal === key
                      ? "border-brand bg-brand/10 text-foreground"
                      : "border-surface-2 bg-surface-2 text-muted"
                  }`}
                >
                  <div className="text-sm font-medium">{label}</div>
                  <div className="text-xs text-muted mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Live macro preview */}
          <MacroPreview form={form} />
        </div>
      )}

      {/* Error */}
      {error && <p className="mt-4 text-sm text-[rgb(var(--bad))]">{error}</p>}

      {/* Nav buttons */}
      <div className={`mt-6 flex gap-3 ${step > 0 ? "flex-row" : "flex-col"}`}>
        {step > 0 && (
          <button className="btn-ghost flex-1" onClick={() => { setError(""); setStep((s) => s - 1); }}>
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button className="btn-primary flex-1" onClick={next}>
            Continue
          </button>
        ) : (
          <button className="btn-primary flex-1" disabled={busy} onClick={submit}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-brand">Sign in</Link>
      </p>
    </main>
  );
}
