"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { notifyExecutionUpdated } from "@/components/execution/QuickCreateModals";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  EXPENSE_CATEGORIES,
  FINANCE_CATEGORIES,
  TRANSACTION_TYPES,
  type FinanceCategory,
  type TransactionType,
} from "@/db/schema/finance";
import {
  WORKOUT_STATUSES,
  WORKOUT_TYPES,
  type WorkoutStatus,
  type WorkoutType,
} from "@/db/schema/fitness";
import {
  EXPENSE_CATEGORY_LABELS,
  paiseToRupeesInput,
  rupeesToPaise,
} from "@/lib/currency";
import { getISTDateKey } from "@/lib/date";
import type { TransactionDTO } from "@/lib/services/finance";
import type {
  DailyHealthMetricDTO,
  WorkoutDTO,
} from "@/lib/services/fitness";
import type { GoalOptionDTO } from "@/lib/services/goals";

interface QuickTransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
  defaultDate?: string;
  editingTransaction?: TransactionDTO | null;
  onSaved?: (tx: TransactionDTO) => void;
}

export function QuickTransactionModal({
  open,
  onClose,
  defaultType = "EXPENSE",
  defaultDate,
  editingTransaction,
  onSaved,
}: QuickTransactionModalProps) {
  const router = useRouter();
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amountRupees, setAmountRupees] = useState("");
  const [category, setCategory] = useState<FinanceCategory>(
    defaultType === "INCOME" ? "SALARY" : "FOOD",
  );
  const [title, setTitle] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    defaultDate ?? getISTDateKey(),
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountRupees(paiseToRupeesInput(editingTransaction.amountPaise));
      setCategory(editingTransaction.category);
      setTitle(editingTransaction.title);
      setTransactionDate(editingTransaction.transactionDate);
      setNotes(editingTransaction.notes ?? "");
    } else {
      setType(defaultType);
      setAmountRupees("");
      setCategory(defaultType === "INCOME" ? "SALARY" : "FOOD");
      setTitle("");
      setTransactionDate(defaultDate ?? getISTDateKey());
      setNotes("");
    }
  }, [defaultDate, defaultType, editingTransaction, open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise < 1) {
      setError("Please enter an amount greater than ₹0.");
      return;
    }
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = editingTransaction
        ? `/api/finance/transactions/${editingTransaction.id}`
        : "/api/finance/transactions";
      const method = editingTransaction ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amountPaise,
          category,
          title: title.trim(),
          transactionDate,
          notes: notes.trim() ? notes.trim() : null,
        }),
      });

      const payload = (await response.json()) as {
        transaction?: TransactionDTO;
        error?: string;
      };

      if (!response.ok || !payload.transaction) {
        setError(payload.error ?? "Failed to save transaction.");
        setSubmitting(false);
        return;
      }

      onSaved?.(payload.transaction);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving transaction.");
      setSubmitting(false);
    }
  }

  const categoryChoices: readonly FinanceCategory[] =
    type === "EXPENSE" ? EXPENSE_CATEGORIES : FINANCE_CATEGORIES;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={
        editingTransaction
          ? "Edit Transaction"
          : type === "INCOME"
            ? "Log Income"
            : "Log Expense"
      }
      subtitle="Amounts are stored in exact integer paise (₹ INR)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {TRANSACTION_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                if (t === "INCOME" && category === "FOOD") {
                  setCategory("SALARY");
                } else if (t === "EXPENSE" && category === "SALARY") {
                  setCategory("FOOD");
                }
              }}
              aria-pressed={type === t}
              className={`h-8 rounded-lg border text-xs font-medium transition-colors ${
                type === t
                  ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]"
              }`}
            >
              {t === "EXPENSE" ? "Expense" : "Income"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="tx-amount"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Amount (₹)
            </label>
            <input
              id="tx-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              autoFocus
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="250"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="tx-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Date (IST)
            </label>
            <input
              id="tx-date"
              name="transactionDate"
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="tx-title"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Title
            </label>
            <input
              id="tx-title"
              name="title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "INCOME" ? "Freelance payout…" : "Lunch / Metro card…"
              }
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="tx-category"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Category
            </label>
            <select
              id="tx-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FinanceCategory)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {categoryChoices.map((cat) => (
                <option key={cat} value={cat}>
                  {EXPENSE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tx-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes (optional)
          </label>
          <input
            id="tx-notes"
            name="notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Merchant, UPI ref, or context…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{editingTransaction ? "Save Changes" : "Save Entry"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface ExerciseDraft {
  exerciseName: string;
  sets: string;
  reps: string;
  weightKg: string;
}

interface QuickWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  editingWorkout?: WorkoutDTO | null;
  goalOptions?: GoalOptionDTO[];
  timeBlockOptions?: Array<{ id: string; title: string; startMinute: number }>;
  onSaved?: (result: { workout: WorkoutDTO; syncedHabitTitles: string[] }) => void;
}

export function QuickWorkoutModal({
  open,
  onClose,
  defaultDate,
  editingWorkout,
  goalOptions: providedGoals,
  timeBlockOptions: providedBlocks,
  onSaved,
}: QuickWorkoutModalProps) {
  const router = useRouter();
  const [goals, setGoals] = useState<GoalOptionDTO[]>(providedGoals ?? []);
  const [blocks, setBlocks] = useState<
    Array<{ id: string; title: string; startMinute: number }>
  >(providedBlocks ?? []);

  const [title, setTitle] = useState("");
  const [workoutType, setWorkoutType] = useState<WorkoutType>("STRENGTH");
  const [workoutDate, setWorkoutDate] = useState(
    defaultDate ?? getISTDateKey(),
  );
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [distanceKm, setDistanceKm] = useState("");
  const [caloriesBurned, setCaloriesBurned] = useState("");
  const [status, setStatus] = useState<WorkoutStatus>("COMPLETED");
  const [goalId, setGoalId] = useState("");
  const [timeBlockId, setTimeBlockId] = useState("");
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState<ExerciseDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedGoals) setGoals(providedGoals);
  }, [providedGoals]);

  useEffect(() => {
    if (providedBlocks) setBlocks(providedBlocks);
  }, [providedBlocks]);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingWorkout) {
      setTitle(editingWorkout.title);
      setWorkoutType(editingWorkout.workoutType);
      setWorkoutDate(editingWorkout.workoutDate);
      setDurationMinutes(String(editingWorkout.durationMinutes));
      setDistanceKm(
        editingWorkout.distanceKm !== null
          ? String(editingWorkout.distanceKm)
          : "",
      );
      setCaloriesBurned(
        editingWorkout.caloriesBurned !== null
          ? String(editingWorkout.caloriesBurned)
          : "",
      );
      setStatus(editingWorkout.status);
      setGoalId(editingWorkout.goalId ?? "");
      setTimeBlockId(editingWorkout.timeBlockId ?? "");
      setNotes(editingWorkout.notes ?? "");
      setExercises(
        editingWorkout.exercises.map((ex) => ({
          exerciseName: ex.exerciseName,
          sets: ex.sets !== null ? String(ex.sets) : "",
          reps: ex.reps !== null ? String(ex.reps) : "",
          weightKg: ex.weightKg !== null ? String(ex.weightKg) : "",
        })),
      );
    } else {
      setTitle("");
      setWorkoutType("STRENGTH");
      setWorkoutDate(defaultDate ?? getISTDateKey());
      setDurationMinutes("45");
      setDistanceKm("");
      setCaloriesBurned("");
      setStatus("COMPLETED");
      setGoalId("");
      setTimeBlockId("");
      setNotes("");
      setExercises([]);
    }

    if (!providedGoals) {
      fetch("/api/goals")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { goals?: GoalOptionDTO[] } | null) => {
          if (d?.goals) setGoals(d.goals);
        })
        .catch(() => {});
    }

    if (!providedBlocks) {
      const targetDate = defaultDate ?? getISTDateKey();
      fetch(`/api/time-blocks?date=${targetDate}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            d: {
              blocks?: Array<{ id: string; title: string; startMinute: number }>;
            } | null,
          ) => {
            if (d?.blocks) setBlocks(d.blocks);
          },
        )
        .catch(() => {});
    }
  }, [defaultDate, editingWorkout, open, providedBlocks, providedGoals]);

  function addExerciseRow() {
    setExercises((prev) => [
      ...prev,
      { exerciseName: "", sets: "3", reps: "10", weightKg: "" },
    ]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Workout title is required.");
      return;
    }

    const duration = Number.parseInt(durationMinutes, 10);
    if (Number.isNaN(duration) || duration < 1) {
      setError("Duration must be at least 1 minute.");
      return;
    }

    const validExercises = exercises
      .filter((ex) => ex.exerciseName.trim().length > 0)
      .map((ex) => ({
        exerciseName: ex.exerciseName.trim(),
        sets: ex.sets ? Number.parseInt(ex.sets, 10) : null,
        reps: ex.reps ? Number.parseInt(ex.reps, 10) : null,
        weightKg: ex.weightKg ? Number.parseFloat(ex.weightKg) : null,
      }));

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = editingWorkout
        ? `/api/fitness/workouts/${editingWorkout.id}`
        : "/api/fitness/workouts";
      const method = editingWorkout ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          workoutType,
          workoutDate,
          durationMinutes: duration,
          distanceKm: distanceKm ? Number.parseFloat(distanceKm) : null,
          caloriesBurned: caloriesBurned
            ? Number.parseInt(caloriesBurned, 10)
            : null,
          status,
          goalId: goalId || null,
          timeBlockId: timeBlockId || null,
          notes: notes.trim() ? notes.trim() : null,
          exercises: validExercises,
        }),
      });

      const payload = (await response.json()) as {
        workout?: WorkoutDTO;
        syncedHabitTitles?: string[];
        error?: string;
      };

      if (!response.ok || !payload.workout) {
        setError(payload.error ?? "Failed to save workout.");
        setSubmitting(false);
        return;
      }

      onSaved?.({
        workout: payload.workout,
        syncedHabitTitles: payload.syncedHabitTitles ?? [],
      });
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving workout.");
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingWorkout ? "Edit Workout" : "Log Workout"}
      subtitle="Completing a workout syncs linked Time Blocks, Goals, and Health Habits."
      maxWidthClass="w-[min(38rem,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="workout-title"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Workout Title
          </label>
          <input
            id="workout-title"
            name="title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Upper Body Push, 5K Morning Run…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="workout-type"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Type
            </label>
            <select
              id="workout-type"
              name="workoutType"
              value={workoutType}
              onChange={(e) => setWorkoutType(e.target.value as WorkoutType)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {WORKOUT_TYPES.map((wt) => (
                <option key={wt} value={wt}>
                  {wt.charAt(0) + wt.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workout-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Date (IST)
            </label>
            <input
              id="workout-date"
              name="workoutDate"
              type="date"
              required
              value={workoutDate}
              onChange={(e) => setWorkoutDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <label
              htmlFor="workout-status"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Status
            </label>
            <select
              id="workout-status"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkoutStatus)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {WORKOUT_STATUSES.map((ws) => (
                <option key={ws} value={ws}>
                  {ws === "COMPLETED" ? "Completed" : "Planned"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="workout-duration"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Duration (min)
            </label>
            <input
              id="workout-duration"
              name="durationMinutes"
              type="number"
              min={1}
              max={1440}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workout-distance"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Distance (km)
            </label>
            <input
              id="workout-distance"
              name="distanceKm"
              type="number"
              step="0.1"
              min="0"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workout-calories"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Calories
            </label>
            <input
              id="workout-calories"
              name="caloriesBurned"
              type="number"
              min={0}
              value={caloriesBurned}
              onChange={(e) => setCaloriesBurned(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="workout-goal"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Linked Goal (optional)
            </label>
            <select
              id="workout-goal"
              name="goalId"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">No Linked Goal</option>
              {goals
                .filter((g) => g.status !== "ARCHIVED")
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workout-block"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Linked Time Block (optional)
            </label>
            <select
              id="workout-block"
              name="timeBlockId"
              value={timeBlockId}
              onChange={(e) => setTimeBlockId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">No Linked Time Block</option>
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Exercise Logs */}
        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Exercise Logs ({exercises.length})
            </span>
            <button
              type="button"
              onClick={addExerciseRow}
              className="h-7 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add Exercise</span>
            </button>
          </div>

          {exercises.map((ex, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[1fr_56px_56px_68px_28px] gap-1.5 items-center"
            >
              <input
                type="text"
                aria-label={`Exercise ${idx + 1} name`}
                value={ex.exerciseName}
                onChange={(e) =>
                  setExercises((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, exerciseName: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Bench Press / Squats"
                className="h-8 px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
              />
              <input
                type="number"
                min={1}
                aria-label={`Exercise ${idx + 1} sets`}
                value={ex.sets}
                onChange={(e) =>
                  setExercises((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, sets: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Sets"
                className="h-8 px-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
              />
              <input
                type="number"
                min={1}
                aria-label={`Exercise ${idx + 1} reps`}
                value={ex.reps}
                onChange={(e) =>
                  setExercises((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, reps: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Reps"
                className="h-8 px-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
              />
              <input
                type="number"
                step="0.5"
                min={0}
                aria-label={`Exercise ${idx + 1} weight kg`}
                value={ex.weightKg}
                onChange={(e) =>
                  setExercises((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, weightKg: e.target.value } : row,
                    ),
                  )
                }
                placeholder="kg"
                className="h-8 px-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
              />
              <button
                type="button"
                aria-label={`Remove exercise ${idx + 1}`}
                onClick={() =>
                  setExercises((prev) => prev.filter((_, i) => i !== idx))
                }
                className="h-8 w-7 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--status-err)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="workout-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Session Notes (optional)
          </label>
          <textarea
            id="workout-notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="PRs, energy level, or recovery notes…"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{editingWorkout ? "Save Changes" : "Save Workout"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface QuickHealthMetricsModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  initialMetrics?: DailyHealthMetricDTO | null;
  onSaved?: (metrics: DailyHealthMetricDTO) => void;
}

export function QuickHealthMetricsModal({
  open,
  onClose,
  defaultDate,
  initialMetrics,
  onSaved,
}: QuickHealthMetricsModalProps) {
  const router = useRouter();
  const [metricDate, setMetricDate] = useState(defaultDate ?? getISTDateKey());
  const [steps, setSteps] = useState("0");
  const [waterMl, setWaterMl] = useState("0");
  const [sleepHours, setSleepHours] = useState("");
  const [sleepQuality, setSleepQuality] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const targetDate = defaultDate ?? getISTDateKey();
    setMetricDate(targetDate);

    if (initialMetrics && initialMetrics.metricDate === targetDate) {
      setSteps(String(initialMetrics.steps));
      setWaterMl(String(initialMetrics.waterMl));
      setSleepHours(
        initialMetrics.sleepHours !== null
          ? String(initialMetrics.sleepHours)
          : "",
      );
      setSleepQuality(
        initialMetrics.sleepQuality !== null
          ? String(initialMetrics.sleepQuality)
          : "",
      );
      setWeightKg(
        initialMetrics.weightKg !== null ? String(initialMetrics.weightKg) : "",
      );
      setNotes(initialMetrics.notes ?? "");
    } else {
      fetch(`/api/fitness?date=${targetDate}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { metrics?: DailyHealthMetricDTO } | null) => {
          if (!d?.metrics) return;
          setSteps(String(d.metrics.steps));
          setWaterMl(String(d.metrics.waterMl));
          setSleepHours(
            d.metrics.sleepHours !== null ? String(d.metrics.sleepHours) : "",
          );
          setSleepQuality(
            d.metrics.sleepQuality !== null
              ? String(d.metrics.sleepQuality)
              : "",
          );
          setWeightKg(
            d.metrics.weightKg !== null ? String(d.metrics.weightKg) : "",
          );
          setNotes(d.metrics.notes ?? "");
        })
        .catch(() => {});
    }
  }, [defaultDate, initialMetrics, open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/fitness/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metricDate,
          steps: Number.parseInt(steps || "0", 10),
          waterMl: Number.parseInt(waterMl || "0", 10),
          sleepHours: sleepHours ? Number.parseFloat(sleepHours) : null,
          sleepQuality: sleepQuality ? Number.parseInt(sleepQuality, 10) : null,
          weightKg: weightKg ? Number.parseFloat(weightKg) : null,
          notes: notes.trim() ? notes.trim() : null,
        }),
      });

      const payload = (await response.json()) as {
        metrics?: DailyHealthMetricDTO;
        error?: string;
      };

      if (!response.ok || !payload.metrics) {
        setError(payload.error ?? "Failed to save health metrics.");
        setSubmitting(false);
        return;
      }

      onSaved?.(payload.metrics);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving metrics.");
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Log Health Metrics"
      subtitle="Water intake syncs automatically with active hydration habits."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="hm-date"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Date (IST)
          </label>
          <input
            id="hm-date"
            name="metricDate"
            type="date"
            required
            value={metricDate}
            onChange={(e) => setMetricDate(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="hm-steps"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Steps
            </label>
            <input
              id="hm-steps"
              name="steps"
              type="number"
              min={0}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hm-water"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Water (ml)
            </label>
            <input
              id="hm-water"
              name="waterMl"
              type="number"
              min={0}
              step={50}
              value={waterMl}
              onChange={(e) => setWaterMl(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="hm-sleep"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Sleep (hrs)
            </label>
            <input
              id="hm-sleep"
              name="sleepHours"
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              placeholder="7.5"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hm-quality"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Quality (1–5)
            </label>
            <select
              id="hm-quality"
              name="sleepQuality"
              value={sleepQuality}
              onChange={(e) => setSleepQuality(e.target.value)}
              className="w-full h-9 px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">—</option>
              {[1, 2, 3, 4, 5].map((q) => (
                <option key={q} value={q}>
                  {q}/5
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hm-weight"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Weight (kg)
            </label>
            <input
              id="hm-weight"
              name="weightKg"
              type="number"
              step="0.1"
              min={20}
              max={400}
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="72.5"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="hm-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes (optional)
          </label>
          <input
            id="hm-notes"
            name="notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Recovery, hydration, or energy note…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Metrics</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
