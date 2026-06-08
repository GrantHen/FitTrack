"use client";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { Workout, Exercise } from "@/lib/types";
import { todayStr } from "@/lib/dates";
import { Page, DateNav, Sheet, Empty } from "@/components/ui";
import { VoiceInput } from "@/components/VoiceInput";

// Epley estimated 1-rep max.
const e1rm = (w: number, reps: number) => (reps > 0 ? Math.round(w * (1 + reps / 30)) : w);
const volume = (ex: Exercise) =>
  ex.sets.reduce((a, s) => a + s.weight * s.reps, 0);

export default function LiftingPage() {
  const [date, setDate] = useState(todayStr());
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(() => {
    api.get<Workout[]>(`/api/workouts?date=${date}`).then(setWorkouts).catch(() => {});
  }, [date]);
  useEffect(() => load(), [load]);

  async function createWorkout(name: string) {
    await api.post("/api/workouts", { date, name: name || null });
    setShowNew(false);
    load();
  }
  async function delWorkout(id: string) {
    await api.del(`/api/workouts/${id}`);
    load();
  }

  return (
    <Page
      title="Lifting"
      right={
        <button onClick={() => setShowNew(true)} className="text-sm text-brand">
          + Workout
        </button>
      }
    >
      <DateNav date={date} onChange={setDate} />

      <div className="mb-4 flex justify-center">
        <VoiceInput mode="workout" date={date} workouts={workouts} onSaved={load} />
      </div>

      {workouts.length === 0 && <Empty>No workout logged. Start one above or use voice.</Empty>}

      <div className="space-y-4">
        {workouts.map((w) => (
          <WorkoutCard key={w.id} workout={w} onChange={load} onDelete={() => delWorkout(w.id)} />
        ))}
      </div>

      <NewWorkoutSheet open={showNew} onClose={() => setShowNew(false)} onCreate={createWorkout} />
    </Page>
  );
}

function WorkoutCard({
  workout,
  onChange,
  onDelete,
}: {
  workout: Workout;
  onChange: () => void;
  onDelete: () => void;
}) {
  const [exName, setExName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [adding, setAdding] = useState(false);

  async function addExercise() {
    if (!exName.trim()) return;
    await api.post("/api/exercises", {
      workoutId: workout.id,
      name: exName,
      muscleGroup: muscle || null,
    });
    setExName("");
    setMuscle("");
    setAdding(false);
    onChange();
  }

  const totalVol = workout.exercises.reduce((a, ex) => a + volume(ex), 0);

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">{workout.name || "Workout"}</h2>
          <span className="text-xs text-muted">
            {workout.exercises.length} exercises · {Math.round(totalVol).toLocaleString()} vol
          </span>
        </div>
        <button className="text-sm text-muted" onClick={onDelete}>Delete</button>
      </div>

      <div className="space-y-3">
        {workout.exercises.map((ex) => (
          <ExerciseBlock key={ex.id} exercise={ex} onChange={onChange} />
        ))}
      </div>

      {adding ? (
        <div className="mt-3 space-y-2">
          <input
            className="field"
            placeholder="Exercise name (e.g. Bench Press)"
            value={exName}
            onChange={(e) => setExName(e.target.value)}
            autoFocus
          />
          <input
            className="field"
            placeholder="Muscle group (optional, e.g. Chest)"
            value={muscle}
            onChange={(e) => setMuscle(e.target.value)}
          />
          <div className="flex gap-2">
            <button className="btn-primary flex-1" onClick={addExercise}>Add</button>
            <button className="btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button className="btn-ghost mt-3 w-full" onClick={() => setAdding(true)}>
          + Add exercise
        </button>
      )}
    </section>
  );
}

function ExerciseBlock({ exercise, onChange }: { exercise: Exercise; onChange: () => void }) {
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");

  const last = exercise.sets[exercise.sets.length - 1];

  async function addSet() {
    await api.post("/api/sets", {
      exerciseId: exercise.id,
      weight: Number(weight) || Number(last?.weight) || 0,
      reps: Number(reps) || Number(last?.reps) || 0,
      unit: last?.unit ?? "lb",
    });
    setWeight("");
    setReps("");
    onChange();
  }
  async function delSet(id: string) {
    await api.del(`/api/sets/${id}`);
    onChange();
  }
  async function delExercise() {
    await api.del(`/api/exercises/${exercise.id}`);
    onChange();
  }

  const top = exercise.sets.reduce(
    (best, s) => (e1rm(s.weight, s.reps) > best ? e1rm(s.weight, s.reps) : best),
    0
  );

  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <span className="font-medium">{exercise.name}</span>
          {exercise.muscleGroup && (
            <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
              {exercise.muscleGroup}
            </span>
          )}
        </div>
        <button className="text-xs text-muted" onClick={delExercise}>Remove</button>
      </div>

      <div className="space-y-1.5">
        {exercise.sets.map((s) => (
          <div key={s.id} className="flex items-center justify-between text-sm">
            <span className="text-muted">Set {s.setNumber}</span>
            <span className="font-medium tabular-nums">
              {s.weight} {s.unit} × {s.reps}
            </span>
            <button className="text-xs text-muted" onClick={() => delSet(s.id)}>✕</button>
          </div>
        ))}
      </div>

      {top > 0 && <div className="mt-2 text-[11px] text-muted">Est. 1RM: {top} {last?.unit}</div>}

      <div className="mt-2 flex items-center gap-2">
        <input
          className="field !py-2 text-center"
          type="number"
          inputMode="decimal"
          placeholder={last ? String(last.weight) : "weight"}
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
        <span className="text-muted">×</span>
        <input
          className="field !py-2 text-center"
          type="number"
          inputMode="numeric"
          placeholder={last ? String(last.reps) : "reps"}
          value={reps}
          onChange={(e) => setReps(e.target.value)}
        />
        <button className="btn-primary !px-4 !py-2" onClick={addSet}>+</button>
      </div>
    </div>
  );
}

function NewWorkoutSheet({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (open) setName("");
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="New workout">
      <div className="space-y-3">
        <div>
          <label className="label">Workout name (optional)</label>
          <input
            className="field"
            placeholder="e.g. Push Day"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <button className="btn-primary w-full" onClick={() => onCreate(name)}>
          Start workout
        </button>
      </div>
    </Sheet>
  );
}
