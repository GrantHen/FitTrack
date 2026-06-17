"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { Page } from "@/components/ui";

interface UserSummary {
  id: string;
  email: string;
  name?: string;
  createdAt: string;
  lastActive: string | null;
  stats: {
    foodEntries: number;
    sleepEntries: number;
    workouts: number;
    bodyWeights: number;
    waterEntries: number;
  };
}

interface UserDetail {
  user: {
    id: string;
    email: string;
    name?: string;
    createdAt: string;
    profile?: any;
    nutritionGoal?: any;
  };
  recentFood: any[];
  recentSleep: any[];
  recentWeights: any[];
  recentWater: any[];
}

function fmtDate(s: string | null): string {
  if (!s) return "—";
  return new Date(s + (s.includes("T") ? "" : "T00:00:00")).toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric",
  });
}

export default function AdminPage() {
  const [users, setUsers]   = useState<UserSummary[]>([]);
  const [error, setError]   = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    api.get<UserSummary[]>("/api/admin/users")
      .then(setUsers)
      .catch((e) => setError(e.message ?? "Access denied"));
  }, []);

  async function selectUser(id: string) {
    setSelected(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const d = await api.get<UserDetail>(`/api/admin/users/${id}`);
      setDetail(d);
    } catch { /* ignore */ } finally {
      setDetailLoading(false);
    }
  }

  if (error) {
    return (
      <Page title="Admin">
        <div className="card text-center py-8">
          <p className="text-2xl mb-2">🔒</p>
          <p className="font-semibold">Access denied</p>
          <p className="text-sm text-muted mt-1">{error}</p>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Admin Panel">
      {/* Summary stats */}
      <section className="card mb-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-2xl font-bold">{users.length}</div>
            <div className="text-xs text-muted">Total users</div>
          </div>
          <div>
            <div className="text-2xl font-bold">
              {users.filter((u) => u.lastActive && u.lastActive >= nDaysAgo(7)).length}
            </div>
            <div className="text-xs text-muted">Active this week</div>
          </div>
          <div>
            <div className="text-2xl font-bold">
              {users.reduce((s, u) => s + u.stats.foodEntries, 0)}
            </div>
            <div className="text-xs text-muted">Total food logs</div>
          </div>
          <div>
            <div className="text-2xl font-bold">
              {users.reduce((s, u) => s + u.stats.workouts, 0)}
            </div>
            <div className="text-xs text-muted">Total workouts</div>
          </div>
        </div>
      </section>

      {/* User list */}
      <h2 className="text-sm font-semibold text-muted mb-2">Users</h2>
      <div className="space-y-2 mb-4">
        {users.map((u) => (
          <button
            key={u.id}
            onClick={() => selectUser(u.id)}
            className={`w-full text-left card py-3 transition-colors ${
              selected === u.id ? "border border-brand" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-sm">{u.name || u.email}</div>
                {u.name && <div className="text-xs text-muted">{u.email}</div>}
              </div>
              <div className="text-right shrink-0 ml-3">
                <div className="text-xs text-muted">Joined {fmtDate(u.createdAt)}</div>
                <div className="text-xs text-muted">Last: {fmtDate(u.lastActive)}</div>
              </div>
            </div>
            <div className="mt-2 flex gap-3 text-[10px] text-muted flex-wrap">
              <span>🍽 {u.stats.foodEntries}</span>
              <span>🌙 {u.stats.sleepEntries}</span>
              <span>🏋️ {u.stats.workouts}</span>
              <span>⚖️ {u.stats.bodyWeights}</span>
              <span>💧 {u.stats.waterEntries}</span>
            </div>
          </button>
        ))}
      </div>

      {/* User detail panel */}
      {selected && (
        <div className="card">
          {detailLoading && <p className="text-sm text-muted text-center py-4">Loading…</p>}
          {detail && <UserDetailView d={detail} />}
        </div>
      )}
    </Page>
  );
}

function UserDetailView({ d }: { d: UserDetail }) {
  const [tab, setTab] = useState<"food" | "sleep" | "weight" | "profile">("food");

  const TABS = [
    { id: "food",    label: "Food" },
    { id: "sleep",   label: "Sleep" },
    { id: "weight",  label: "Weight" },
    { id: "profile", label: "Profile" },
  ] as const;

  // Group food by date
  const foodByDate = d.recentFood.reduce((acc, f) => {
    (acc[f.date] = acc[f.date] ?? []).push(f);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="space-y-3">
      <div>
        <div className="font-semibold">{d.user.name || d.user.email}</div>
        {d.user.name && <div className="text-xs text-muted">{d.user.email}</div>}
        <div className="text-xs text-muted">Joined {fmtDate(d.user.createdAt)}</div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 border-b border-surface-2 pb-2">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`text-sm pb-1 font-medium transition-colors ${
              tab === id ? "text-brand border-b-2 border-brand" : "text-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Food tab */}
      {tab === "food" && (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {Object.keys(foodByDate).length === 0 && (
            <p className="text-sm text-muted text-center py-3">No food logged this week</p>
          )}
          {Object.entries(foodByDate).map(([date, entries]) => {
            const totalCal = (entries as any[]).reduce((s: number, e: any) => s + e.calories, 0);
            return (
              <div key={date}>
                <div className="flex justify-between text-xs text-muted mb-1">
                  <span className="font-semibold">{fmtDate(date)}</span>
                  <span>{Math.round(totalCal)} kcal total</span>
                </div>
                {(entries as any[]).map((f: any, i: number) => (
                  <div key={i} className="flex justify-between text-xs py-0.5">
                    <span className="truncate mr-2">{f.name}</span>
                    <span className="text-muted shrink-0">{Math.round(f.calories)} kcal</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Sleep tab */}
      {tab === "sleep" && (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {d.recentSleep.length === 0 && (
            <p className="text-sm text-muted text-center py-3">No sleep logged this week</p>
          )}
          {d.recentSleep.map((s: any) => (
            <div key={s.date} className="flex justify-between text-sm">
              <span className="text-muted">{fmtDate(s.date)}</span>
              <span>{Math.floor(s.durationMin / 60)}h {s.durationMin % 60}m · ⭐{s.quality}</span>
            </div>
          ))}
        </div>
      )}

      {/* Weight tab */}
      {tab === "weight" && (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {d.recentWeights.length === 0 && (
            <p className="text-sm text-muted text-center py-3">No weights logged</p>
          )}
          {d.recentWeights.map((w: any) => (
            <div key={w.date} className="flex justify-between text-sm">
              <span className="text-muted">{fmtDate(w.date)}</span>
              <span>{w.weight} {w.unit}</span>
            </div>
          ))}
        </div>
      )}

      {/* Profile tab */}
      {tab === "profile" && (
        <div className="space-y-1.5 text-sm">
          {d.user.profile ? (
            <>
              {d.user.profile.sex && <div className="flex justify-between"><span className="text-muted">Sex</span><span>{d.user.profile.sex}</span></div>}
              {d.user.profile.birthDate && <div className="flex justify-between"><span className="text-muted">DOB</span><span>{d.user.profile.birthDate}</span></div>}
              {d.user.profile.heightCm && <div className="flex justify-between"><span className="text-muted">Height</span><span>{d.user.profile.heightCm} cm</span></div>}
              <div className="flex justify-between"><span className="text-muted">Goal</span><span>{d.user.profile.fitnessGoal}</span></div>
              <div className="flex justify-between"><span className="text-muted">Activity</span><span>{d.user.profile.activityLevel}</span></div>
              <div className="flex justify-between"><span className="text-muted">Sleep target</span><span>{Math.floor(d.user.profile.targetSleepMin / 60)}h {d.user.profile.targetSleepMin % 60}m</span></div>
            </>
          ) : (
            <p className="text-muted text-sm">No profile set</p>
          )}
          {d.user.nutritionGoal && (
            <>
              <div className="mt-2 text-xs font-semibold text-muted uppercase tracking-wide">Nutrition goals</div>
              {["calories", "protein", "carbs", "fat", "fiber", "water"].map((k) => (
                d.user.nutritionGoal[k] ? (
                  <div key={k} className="flex justify-between">
                    <span className="text-muted capitalize">{k}</span>
                    <span>{d.user.nutritionGoal[k]}{k === "calories" ? " kcal" : k === "water" ? " ml" : "g"}</span>
                  </div>
                ) : null
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function nDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function fmtDateFull(s: string): string {
  return new Date(s + "T00:00:00").toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric",
  });
}
