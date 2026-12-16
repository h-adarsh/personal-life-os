"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { notifyExecutionUpdated } from "@/components/execution/QuickCreateModals";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  GOAL_AUTO_TRACK_MODES,
  GOAL_CATEGORIES,
  GOAL_HORIZONS,
  type GoalAutoTrackMode,
  type GoalCategory,
  type GoalHorizon,
} from "@/db/schema/goals";
import {
  HABIT_CATEGORIES,
  HABIT_FREQUENCIES,
  type HabitCategory,
  type HabitFrequency,
} from "@/db/schema/habits";
import type { TaskDTO } from "@/lib/services/execution";
import type { GoalDTO, GoalOptionDTO } from "@/lib/services/goals";
import type { HabitDTO } from "@/lib/services/habits";

interface QuickHabitModalProps {
  open: boolean;
  onClose: () => void;
  goals?: GoalOptionDTO[];
  editingHabit?: HabitDTO | null;
  onSaved?: (habit: HabitDTO) => void;
}

export function QuickHabitModal({
  open,
  onClose,
  goals: providedGoals,
  editingHabit,
  onSaved,
}: QuickHabitModalProps) {
  const router = useRouter();
  const [goals, setGoals] = useState<GoalOptionDTO[]>(providedGoals ?? []);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<HabitCategory>("HEALTH");
  const [frequency, setFrequency] = useState<HabitFrequency>("DAILY");
  const [targetCount, setTargetCount] = useState("1");
  const [unit, setUnit] = useState("");
  const [goalId, setGoalId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedGoals) setGoals(providedGoals);
  }, [providedGoals]);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingHabit) {
      setTitle(editingHabit.title);
      setDescription(editingHabit.description ?? "");
      setCategory(editingHabit.category);
      setFrequency(editingHabit.frequency);
      setTargetCount(String(editingHabit.targetCount));
      setUnit(editingHabit.unit ?? "");
      setGoalId(editingHabit.goalId ?? "");
    } else {
      setTitle("");
      setDescription("");
      setCategory("HEALTH");
      setFrequency("DAILY");
      setTargetCount("1");
      setUnit("");
      setGoalId("");
    }

    if (!providedGoals) {
      fetch("/api/goals")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { goals?: GoalOptionDTO[] } | null) => {
          if (data?.goals) setGoals(data.goals);
        })
        .catch(() => {
          // Non-fatal
        });
    }
  }, [editingHabit, open, providedGoals]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;

    const parsedTarget = Number.parseInt(targetCount, 10);
    if (Number.isNaN(parsedTarget) || parsedTarget < 1) {
      setError("Target count must be at least 1.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = editingHabit
        ? `/api/habits/${editingHabit.id}`
        : "/api/habits";
      const method = editingHabit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          category,
          frequency,
          targetCount: parsedTarget,
          unit: unit.trim() ? unit.trim() : null,
          goalId: goalId || null,
        }),
      });

      const payload = (await response.json()) as {
        habit?: HabitDTO;
        error?: string;
      };

      if (!response.ok || !payload.habit) {
        setError(payload.error ?? "Failed to save habit.");
        setSubmitting(false);
        return;
      }

      onSaved?.(payload.habit);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving habit.");
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingHabit ? "Edit Habit" : "New Habit"}
      subtitle="Consistency streaks are anchored to Asia/Kolkata (IST)."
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
            htmlFor="quick-habit-title"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Habit Title
          </label>
          <input
            id="quick-habit-title"
            name="title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Drink 8 glasses of water, Read 20 pages…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-habit-category"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Category
            </label>
            <select
              id="quick-habit-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as HabitCategory)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {HABIT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace("_", " ").toLowerCase().replace(/^\w/, (ch) => ch.toUpperCase())}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-habit-frequency"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Frequency
            </label>
            <select
              id="quick-habit-frequency"
              name="frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {HABIT_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {f.charAt(0) + f.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-habit-target"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Target Count (1 = Checkbox)
            </label>
            <input
              id="quick-habit-target"
              name="targetCount"
              type="number"
              min={1}
              max={1000}
              required
              value={targetCount}
              onChange={(e) => setTargetCount(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-habit-unit"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Unit (optional)
            </label>
            <input
              id="quick-habit-unit"
              name="unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="glasses, pages, mins…"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="quick-habit-goal"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Linked Goal (optional)
          </label>
          <select
            id="quick-habit-goal"
            name="goalId"
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
            htmlFor="quick-habit-desc"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Cue / Description (optional)
          </label>
          <textarea
            id="quick-habit-desc"
            name="description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="After morning coffee, 20 minutes uninterrupted…"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{editingHabit ? "Save Habit" : "Create Habit"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface QuickGoalModalProps {
  open: boolean;
  onClose: () => void;
  editingGoal?: GoalDTO | null;
  availableTasks?: TaskDTO[];
  availableHabits?: HabitDTO[];
  onSaved?: (goal: GoalDTO) => void;
}

export function QuickGoalModal({
  open,
  onClose,
  editingGoal,
  availableTasks: providedTasks,
  availableHabits: providedHabits,
  onSaved,
}: QuickGoalModalProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<GoalCategory>("PERSONAL");
  const [horizon, setHorizon] = useState<GoalHorizon>("QUARTERLY");
  const [autoTrackMode, setAutoTrackMode] =
    useState<GoalAutoTrackMode>("LINKED_ITEMS");
  const [targetValue, setTargetValue] = useState("100");
  const [currentValue, setCurrentValue] = useState("0");
  const [unit, setUnit] = useState("%");
  const [targetDate, setTargetDate] = useState("");
  const [milestoneDraft, setMilestoneDraft] = useState("");
  const [inlineMilestones, setInlineMilestones] = useState<
    Array<{ title: string; dueDate: string }>
  >([]);
  const [tasksList, setTasksList] = useState<TaskDTO[]>(providedTasks ?? []);
  const [habitsList, setHabitsList] = useState<HabitDTO[]>(
    providedHabits ?? [],
  );
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedTasks) setTasksList(providedTasks);
  }, [providedTasks]);

  useEffect(() => {
    if (providedHabits) setHabitsList(providedHabits);
  }, [providedHabits]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setMilestoneDraft("");

    if (editingGoal) {
      setTitle(editingGoal.title);
      setDescription(editingGoal.description ?? "");
      setCategory(editingGoal.category);
      setHorizon(editingGoal.horizon);
      setAutoTrackMode(editingGoal.autoTrackMode);
      setTargetValue(String(editingGoal.targetValue));
      setCurrentValue(String(editingGoal.currentValue));
      setUnit(editingGoal.unit);
      setTargetDate(editingGoal.targetDate ?? "");
      setInlineMilestones([]);
      setSelectedTaskIds(editingGoal.linkedTasks.map((t) => t.id));
      setSelectedHabitIds(editingGoal.linkedHabits.map((h) => h.id));
    } else {
      setTitle("");
      setDescription("");
      setCategory("PERSONAL");
      setHorizon("QUARTERLY");
      setAutoTrackMode("LINKED_ITEMS");
      setTargetValue("100");
      setCurrentValue("0");
      setUnit("%");
      setTargetDate("");
      setInlineMilestones([]);
      setSelectedTaskIds([]);
      setSelectedHabitIds([]);
    }

    if (!providedTasks) {
      fetch("/api/tasks")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { tasks?: TaskDTO[] } | null) => {
          if (data?.tasks) {
            setTasksList(data.tasks.filter((t) => t.parentTaskId === null));
          }
        })
        .catch(() => {});
    }

    if (!providedHabits) {
      fetch("/api/habits?archived=false")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { habits?: HabitDTO[] } | null) => {
          if (data?.habits) setHabitsList(data.habits);
        })
        .catch(() => {});
    }
  }, [editingGoal, open, providedHabits, providedTasks]);

  function addInlineMilestone() {
    if (!milestoneDraft.trim()) return;
    setInlineMilestones((prev) => [
      ...prev,
      { title: milestoneDraft.trim(), dueDate: "" },
    ]);
    setMilestoneDraft("");
  }

  function toggleSelection(id: string, list: string[], setter: (v: string[]) => void) {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;

    const parsedTarget = Number.parseInt(targetValue, 10);
    const parsedCurrent = Number.parseInt(currentValue, 10);

    if (Number.isNaN(parsedTarget) || parsedTarget < 1) {
      setError("Target value must be at least 1.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = editingGoal
        ? `/api/goals/${editingGoal.id}`
        : "/api/goals";
      const method = editingGoal ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          category,
          horizon,
          autoTrackMode,
          targetValue: parsedTarget,
          currentValue: Number.isNaN(parsedCurrent) ? 0 : Math.max(0, parsedCurrent),
          unit: unit.trim() || "%",
          targetDate: targetDate || null,
          linkedTaskIds: selectedTaskIds,
          linkedHabitIds: selectedHabitIds,
          ...(!editingGoal && inlineMilestones.length > 0
            ? {
                milestones: inlineMilestones.map((m) => ({
                  title: m.title,
                  dueDate: m.dueDate || null,
                })),
              }
            : {}),
        }),
      });

      const payload = (await response.json()) as {
        goal?: GoalDTO;
        error?: string;
      };

      if (!response.ok || !payload.goal) {
        setError(payload.error ?? "Failed to save goal.");
        setSubmitting(false);
        return;
      }

      onSaved?.(payload.goal);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving goal.");
      setSubmitting(false);
    }
  }

  const topTasks = tasksList.filter((t) => t.parentTaskId === null);
  const activeHabits = habitsList.filter((h) => !h.isArchived);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingGoal ? "Edit Goal" : "New Goal"}
      subtitle="Link milestones, tasks, and habits for automatic progress tracking."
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
            htmlFor="quick-goal-title"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Goal Title
          </label>
          <input
            id="quick-goal-title"
            name="title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Run a 10K under 50 mins, Ship Life OS v1…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-horizon"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Horizon
            </label>
            <select
              id="quick-goal-horizon"
              name="horizon"
              value={horizon}
              onChange={(e) => setHorizon(e.target.value as GoalHorizon)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {GOAL_HORIZONS.map((h) => (
                <option key={h} value={h}>
                  {h.charAt(0) + h.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-category"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Category
            </label>
            <select
              id="quick-goal-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as GoalCategory)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0) + c.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <label
              htmlFor="quick-goal-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Target Date (IST)
            </label>
            <input
              id="quick-goal-date"
              name="targetDate"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-mode"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Tracking
            </label>
            <select
              id="quick-goal-mode"
              name="autoTrackMode"
              value={autoTrackMode}
              onChange={(e) =>
                setAutoTrackMode(e.target.value as GoalAutoTrackMode)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {GOAL_AUTO_TRACK_MODES.map((m) => (
                <option key={m} value={m}>
                  {m === "LINKED_ITEMS" ? "Auto (Linked Items)" : "Manual"}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-target"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Target Value
            </label>
            <input
              id="quick-goal-target"
              name="targetValue"
              type="number"
              min={1}
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-unit"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Unit
            </label>
            <input
              id="quick-goal-unit"
              name="unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="%"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        {autoTrackMode === "MANUAL" && (
          <div className="space-y-1.5">
            <label
              htmlFor="quick-goal-current"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Current Value
            </label>
            <input
              id="quick-goal-current"
              name="currentValue"
              type="number"
              min={0}
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="quick-goal-desc"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Why &amp; Outcome (optional)
          </label>
          <textarea
            id="quick-goal-desc"
            name="description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Clear outcome or motivation…"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        {/* Inline Milestones for new goals */}
        {!editingGoal && (
          <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
            <label
              htmlFor="quick-goal-milestone"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Initial Milestones (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="quick-goal-milestone"
                name="milestoneDraft"
                type="text"
                value={milestoneDraft}
                onChange={(e) => setMilestoneDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addInlineMilestone();
                  }
                }}
                placeholder="Add milestone title…"
                className="flex-1 h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={addInlineMilestone}
                className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            {inlineMilestones.length > 0 && (
              <ul className="space-y-1">
                {inlineMilestones.map((m, idx) => (
                  <li
                    key={`${m.title}-${idx}`}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs"
                  >
                    <span className="truncate">{m.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setInlineMilestones((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                      aria-label={`Remove milestone ${m.title}`}
                      className="text-[var(--text-muted)] hover:text-[var(--status-err)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Link Existing Tasks & Habits */}
        {(topTasks.length > 0 || activeHabits.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
            {topTasks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
                  Link Tasks ({selectedTaskIds.length})
                </p>
                <div className="max-h-28 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5 space-y-1">
                  {topTasks.slice(0, 25).map((task) => (
                    <label
                      key={task.id}
                      className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[var(--bg-hover)] text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedTaskIds.includes(task.id)}
                        onChange={() =>
                          toggleSelection(
                            task.id,
                            selectedTaskIds,
                            setSelectedTaskIds,
                          )
                        }
                      />
                      <span className="truncate">{task.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {activeHabits.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
                  Link Habits ({selectedHabitIds.length})
                </p>
                <div className="max-h-28 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5 space-y-1">
                  {activeHabits.map((habit) => (
                    <label
                      key={habit.id}
                      className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-[var(--bg-hover)] text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedHabitIds.includes(habit.id)}
                        onChange={() =>
                          toggleSelection(
                            habit.id,
                            selectedHabitIds,
                            setSelectedHabitIds,
                          )
                        }
                      />
                      <span className="truncate">{habit.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{editingGoal ? "Save Changes" : "Create Goal"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
