"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { todayStr } from "@/lib/dates";
import { Page, DateNav, ProgressRing, Sheet, Empty } from "@/components/ui";

type GoalItem = {
  id: string;
  title: string;
  description: string | null;
  repeating: boolean;
  completed: boolean;
};
type GoalsResp = { date: string; completed: number; total: number; items: GoalItem[] };

export default function GoalsPage() {
  const [date, setDate] = useState(todayStr());
  const [data, setData] = useState<GoalsResp | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<GoalItem | null>(null);

  const load = useCallback(() => {
    api.get<GoalsResp>(`/api/goals?date=${date}`).then(setData).catch(() => {});
  }, [date]);
  useEffect(() => load(), [load]);

  async function toggle(g: GoalItem) {
    // Optimistic update for snappy taps.
    setData((d) =>
      d
        ? {
            ...d,
            items: d.items.map((i) => (i.id === g.id ? { ...i, completed: !i.completed } : i)),
            completed: d.completed + (g.completed ? -1 : 1),
          }
        : d
    );
    await api.post(`/api/goals/${g.id}/complete`, { date, completed: !g.completed });
    load();
  }

  async function del(id: string) {
    await api.del(`/api/goals/${id}`);
    load();
  }

  const pct = data && data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;

  return (
    <Page
      title="Goals"
      right={
        <button onClick={() => setShowAdd(true)} className="text-sm text-brand">
          + Add
        </button>
      }
    >
      <DateNav date={date} onChange={setDate} />

      <section className="card mb-4 flex items-center gap-4">
        <ProgressRing
          value={data?.completed ?? 0}
          goal={data?.total || 1}
          size={96}
          stroke={10}
          label={<span className="text-xl font-bold">{pct}%</span>}
        />
        <div>
          <div className="text-lg font-semibold">
            {data?.completed ?? 0} of {data?.total ?? 0} done
          </div>
          <div className="text-sm text-muted">Keep the streak going today.</div>
        </div>
      </section>

      <section className="space-y-2">
        {data && data.items.length === 0 && <Empty>No goals yet. Add your first habit.</Empty>}
        {data?.items.map((g) => (
          <div key={g.id} className="card flex items-center gap-3 py-3">
            <button
              onClick={() => toggle(g)}
              aria-label="Toggle complete"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                g.completed ? "border-brand bg-brand text-black" : "border-border text-transparent"
              }`}
            >
              ✓
            </button>
            <button className="min-w-0 flex-1 text-left" onClick={() => toggle(g)}>
              <div className={`truncate font-medium ${g.completed ? "text-muted line-through" : ""}`}>
                {g.title}
              </div>
              {g.description && <div className="truncate text-xs text-muted">{g.description}</div>}
              {!g.repeating && <div className="text-[10px] text-muted">one-time</div>}
            </button>
            <div className="flex shrink-0 gap-3 text-sm">
              <button className="text-brand" onClick={() => setEditing(g)}>Edit</button>
              <button className="text-muted" onClick={() => del(g.id)}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      <GoalSheet
        open={showAdd || !!editing}
        editing={editing}
        date={date}
        onClose={() => {
          setShowAdd(false);
          setEditing(null);
        }}
        onSaved={() => {
          setShowAdd(false);
          setEditing(null);
          load();
        }}
      />
    </Page>
  );
}

function GoalSheet({
  open,
  editing,
  date,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: GoalItem | null;
  date: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repeating, setRepeating] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description ?? "");
      setRepeating(editing.repeating);
    } else if (open) {
      setTitle("");
      setDescription("");
      setRepeating(true);
    }
  }, [editing, open]);

  async function save() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      if (editing) {
        await api.patch(`/api/goals/${editing.id}`, { title, description, repeating });
      } else {
        await api.post("/api/goals", { title, description, repeating, date });
      }
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Edit goal" : "New goal"}>
      <div className="space-y-3">
        <div>
          <label className="label">Title</label>
          <input
            className="field"
            placeholder="e.g. Walk 8,000 steps"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <input
            className="field"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => setRepeating(!repeating)}
          className="flex w-full items-center justify-between rounded-xl bg-surface-2 border border-border px-3.5 py-3"
        >
          <span className="text-left text-sm">
            Repeat daily
            <span className="block text-xs text-muted">
              {repeating ? "Shows every day until turned off" : "One-time goal for this date"}
            </span>
          </span>
          <span
            className={`relative h-6 w-11 rounded-full transition-colors ${
              repeating ? "bg-brand" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                repeating ? "left-[22px]" : "left-0.5"
              }`}
            />
          </span>
        </button>
        <button className="btn-primary w-full" disabled={busy} onClick={save}>
          {busy ? "Saving…" : editing ? "Save changes" : "Add goal"}
        </button>
      </div>
    </Sheet>
  );
}
