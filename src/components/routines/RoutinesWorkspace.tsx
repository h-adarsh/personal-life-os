"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  EXECUTION_UPDATED_EVENT,
  notifyExecutionUpdated,
} from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { ROUTINE_TYPES, type RoutineType } from "@/db/schema/routines";
import {
  addDaysToISTDateKey,
  formatDurationMinutes,
  formatISTDateKeyLabel,
  formatMinutesTo12h,
} from "@/lib/date";
import { ROUTINE_TYPE_LABELS } from "@/lib/meals-labels";
import type {
  RoutineDTO,
  RoutineHabitOption,
  RoutinesDayData,
  RoutineStepDTO,
  RoutineTimeBlockOption,
} from "@/lib/services/routines";

const ROUTINE_TYPE_BADGE: Record<RoutineType, string> = {
  MORNING:
    "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  NIGHT:
    "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  SKINCARE:
    "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400",
  CUSTOM:
    "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]",
};

function RoutineTypeIcon({ type }: { type: RoutineType }) {
  if (type === "MORNING") return <Sun className="h-3.5 w-3.5 text-amber-500" />;
  if (type === "NIGHT") return <Moon className="h-3.5 w-3.5 text-indigo-400" />;
  if (type === "SKINCARE") {
    return <Sparkles className="h-3.5 w-3.5 text-teal-500" />;
  }
  return <Repeat className="h-3.5 w-3.5 text-[var(--text-muted)]" />;
}

interface EditableStepRow {
  localKey: string;
  id?: string;
  title: string;
  durationMinutes: string;
}

interface RoutineFormModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  editingRoutine?: RoutineDTO | null;
  habitOptions: RoutineHabitOption[];
  timeBlockOptions: RoutineTimeBlockOption[];
  onSaved: () => Promise<void> | void;
}

function RoutineFormModal({
  open,
  onClose,
  dateKey,
  editingRoutine,
  habitOptions,
  timeBlockOptions,
  onSaved,
}: RoutineFormModalProps) {
  const [title, setTitle] = useState("");
  const [routineType, setRoutineType] = useState<RoutineType>("MORNING");
  const [targetTime, setTargetTime] = useState("07:00");
  const [habitId, setHabitId] = useState("");
  const [timeBlockId, setTimeBlockId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [steps, setSteps] = useState<EditableStepRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingRoutine) {
      setTitle(editingRoutine.title);
      setRoutineType(editingRoutine.routineType);
      setTargetTime(editingRoutine.targetTime ?? "");
      setHabitId(editingRoutine.habitId ?? "");
      setTimeBlockId(editingRoutine.timeBlockId ?? "");
      setIsActive(editingRoutine.isActive);
      setSteps(
        editingRoutine.steps.length > 0
          ? editingRoutine.steps.map((s) => ({
              localKey: s.id,
              id: s.id,
              title: s.title,
              durationMinutes:
                s.durationMinutes !== null ? String(s.durationMinutes) : "",
            }))
          : [{ localKey: "s-0", title: "", durationMinutes: "" }],
      );
    } else {
      setTitle("");
      setRoutineType("MORNING");
      setTargetTime("07:00");
      setHabitId("");
      setTimeBlockId("");
      setIsActive(true);
      setSteps([
        { localKey: "new-0", title: "", durationMinutes: "" },
        { localKey: "new-1", title: "", durationMinutes: "" },
      ]);
    }
    setError(null);
  }, [open, editingRoutine]);

  function addStepRow() {
    setSteps((prev) => [
      ...prev,
      {
        localKey: `step-${Date.now()}-${prev.length}`,
        title: "",
        durationMinutes: "",
      },
    ]);
  }

  function moveStep(index: number, delta: -1 | 1) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const current = copy[index];
      const target = copy[nextIndex];
      if (!current || !target) return prev;
      copy[index] = target;
      copy[nextIndex] = current;
      return copy;
    });
  }

  function removeStep(index: number) {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Routine title is required.");
      return;
    }

    const cleanedSteps = steps
      .map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        title: row.title.trim(),
        durationMinutes: row.durationMinutes.trim()
          ? Number(row.durationMinutes)
          : null,
      }))
      .filter((row) => row.title.length > 0);

    if (cleanedSteps.length === 0) {
      setError("Add at least one named step to this routine.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = editingRoutine
        ? `/api/routines/${editingRoutine.id}?date=${encodeURIComponent(dateKey)}`
        : "/api/routines";
      const response = await fetch(endpoint, {
        method: editingRoutine ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          routineType,
          targetTime: targetTime.trim() ? targetTime.trim() : null,
          habitId: habitId || null,
          timeBlockId: timeBlockId || null,
          isActive,
          steps: cleanedSteps,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Failed to save routine.");
        return;
      }
      notifyExecutionUpdated();
      await onSaved();
      onClose();
    } catch {
      setError("Network error while saving routine.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingRoutine ? "Edit Routine" : "New Routine"}
      subtitle="Completing 100% of steps syncs linked Habits and Daily Planner time blocks."
      maxWidthClass="w-[min(36rem,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
          >
            {error}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="routine-title"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Routine Title
            </label>
            <input
              id="routine-title"
              name="title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g., Morning Reset, PM Skincare"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="routine-type"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Type
            </label>
            <select
              id="routine-type"
              name="routineType"
              value={routineType}
              onChange={(event) =>
                setRoutineType(event.target.value as RoutineType)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {ROUTINE_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {ROUTINE_TYPE_LABELS[rt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="routine-time"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Target Time
            </label>
            <input
              id="routine-time"
              name="targetTime"
              type="time"
              value={targetTime}
              onChange={(event) => setTargetTime(event.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="routine-habit"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Link Habit (optional)
            </label>
            <select
              id="routine-habit"
              name="habitId"
              value={habitId}
              onChange={(event) => setHabitId(event.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">Auto-match or none</option>
              {habitOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="routine-block"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Link Time Block
            </label>
            <select
              id="routine-block"
              name="timeBlockId"
              value={timeBlockId}
              onChange={(event) => setTimeBlockId(event.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">None</option>
              {timeBlockOptions.map((tb) => (
                <option key={tb.id} value={tb.id}>
                  {tb.title} ({formatMinutesTo12h(tb.startMinute)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic Steps Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Steps ({steps.length})
            </span>
            <button
              type="button"
              onClick={addStepRow}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)]"
            >
              <Plus className="h-3 w-3" />
              Add Step
            </button>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {steps.map((step, index) => (
              <div
                key={step.localKey}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2"
              >
                <span className="w-5 text-center text-[11px] font-mono text-[var(--text-muted)]">
                  {index + 1}.
                </span>
                <input
                  type="text"
                  aria-label={`Step ${index + 1} title`}
                  value={step.title}
                  onChange={(event) =>
                    setSteps((prev) =>
                      prev.map((row, i) =>
                        i === index ? { ...row, title: event.target.value } : row,
                      ),
                    )
                  }
                  placeholder="Step action (e.g., Hydrate, Cleanser)"
                  className="min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                />
                <input
                  type="number"
                  min="1"
                  max="480"
                  aria-label={`Step ${index + 1} duration minutes`}
                  value={step.durationMinutes}
                  onChange={(event) =>
                    setSteps((prev) =>
                      prev.map((row, i) =>
                        i === index
                          ? { ...row, durationMinutes: event.target.value }
                          : row,
                      ),
                    )
                  }
                  placeholder="min"
                  className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                />
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => moveStep(index, -1)}
                  aria-label={`Move step ${index + 1} up`}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === steps.length - 1}
                  onClick={() => moveStep(index, 1)}
                  aria-label={`Move step ${index + 1} down`}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={steps.length <= 1}
                  onClick={() => removeStep(index)}
                  aria-label={`Remove step ${index + 1}`}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-rose-500 disabled:opacity-30"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <label
          htmlFor="routine-active"
          className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <input
            id="routine-active"
            name="isActive"
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          Active daily routine (shown on Home Dashboard)
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            {editingRoutine ? "Save Routine" : "Create Routine"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface RoutinesWorkspaceProps {
  initialData: RoutinesDayData;
}

export function RoutinesWorkspace({ initialData }: RoutinesWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<RoutinesDayData>(initialData);
  const [dateKey, setDateKey] = useState(initialData.dateKey);
  const [loadingDay, setLoadingDay] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineDTO | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<RoutineDTO | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadDay = useCallback(async (targetDateKey: string) => {
    setLoadingDay(true);
    try {
      const response = await fetch(
        `/api/routines?date=${encodeURIComponent(targetDateKey)}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as RoutinesDayData;
      if (payload && payload.dateKey) {
        setData(payload);
      }
    } finally {
      setLoadingDay(false);
    }
  }, []);

  useEffect(() => {
    const handleSync = () => {
      void loadDay(dateKey);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(EXECUTION_UPDATED_EVENT, handleSync);
  }, [loadDay, dateKey]);

  function handleChangeDate(nextDateKey: string) {
    setDateKey(nextDateKey);
    void loadDay(nextDateKey);
  }

  function applyCascadeFeedback(
    routine: RoutineDTO,
    syncedHabitTitle: string | null,
    syncedTimeBlockTitle: string | null,
  ) {
    if (!routine.isFullyCompleted) {
      setFeedback(null);
      return;
    }
    const parts: string[] = [];
    if (syncedHabitTitle) parts.push(`habit "${syncedHabitTitle}"`);
    if (syncedTimeBlockTitle) parts.push(`time block "${syncedTimeBlockTitle}"`);
    setFeedback(
      parts.length > 0
        ? `Completed "${routine.title}" and synced ${parts.join(" · ")}.`
        : `Completed "${routine.title}".`,
    );
  }

  async function handleToggleStep(routine: RoutineDTO, step: RoutineStepDTO) {
    setBusyKey(`step:${step.id}`);
    try {
      const response = await fetch(`/api/routines/${routine.id}/steps/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stepId: step.id,
          logDate: dateKey,
          isCompleted: !step.isCompleted,
        }),
      });
      const payload = (await response.json()) as {
        routine?: RoutineDTO;
        syncedHabitTitle?: string | null;
        syncedTimeBlockTitle?: string | null;
      };
      if (response.ok && payload.routine) {
        applyCascadeFeedback(
          payload.routine,
          payload.syncedHabitTitle ?? null,
          payload.syncedTimeBlockTitle ?? null,
        );
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCompleteAll(routine: RoutineDTO) {
    const nextState = !routine.isFullyCompleted;
    setBusyKey(`all:${routine.id}`);
    try {
      const response = await fetch(`/api/routines/${routine.id}/complete-all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logDate: dateKey,
          isCompleted: nextState,
        }),
      });
      const payload = (await response.json()) as {
        routine?: RoutineDTO;
        syncedHabitTitle?: string | null;
        syncedTimeBlockTitle?: string | null;
      };
      if (response.ok && payload.routine) {
        applyCascadeFeedback(
          payload.routine,
          payload.syncedHabitTitle ?? null,
          payload.syncedTimeBlockTitle ?? null,
        );
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteRoutine() {
    if (!confirmDelete) return;
    setBusyKey(`del:${confirmDelete.id}`);
    try {
      const response = await fetch(`/api/routines/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setConfirmDelete(null);
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Daily Operations / Phase 4
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <Repeat className="h-5 w-5 text-[var(--text-muted)]" />
            Routines &amp; Personal Care
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Morning, night, and skincare checklists synced with Habits and Daily Planner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => handleChangeDate(addDaysToISTDateKey(dateKey, -1))}
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleChangeDate(data.todayKey)}
              className="px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:underline"
            >
              {loadingDay
                ? "Loading..."
                : dateKey === data.todayKey
                  ? "Today"
                  : formatISTDateKeyLabel(dateKey, true)}
            </button>
            <button
              type="button"
              onClick={() => handleChangeDate(addDaysToISTDateKey(dateKey, 1))}
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <input
            type="date"
            value={dateKey}
            onChange={(event) => {
              if (event.target.value) handleChangeDate(event.target.value);
            }}
            aria-label="Select routine date"
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
          />

          <button
            type="button"
            onClick={() => {
              setEditingRoutine(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New Routine
          </button>
        </div>
      </header>

      {feedback ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Summary Strip */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Active Routines
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.completedRoutinesCount} / {data.summary.activeCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            completed for {formatISTDateKeyLabel(dateKey)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Steps Checked
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.completedStepsCount} / {data.summary.totalStepsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            across active routines
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Completion Rate
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.totalStepsCount > 0
              ? `${Math.round((data.summary.completedStepsCount / data.summary.totalStepsCount) * 100)}%`
              : "0%"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            100% routine triggers habit &amp; block sync
          </p>
        </div>
      </section>

      {/* Routine Cards */}
      {data.routines.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <Repeat className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No routines created yet
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Build a Morning, Night, or Skincare sequence with steps and optional Habit/Planner links.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.routines.map((routine) => {
            const pct =
              routine.totalStepsCount > 0
                ? Math.round(
                    (routine.completedStepsCount / routine.totalStepsCount) *
                      100,
                  )
                : 0;
            return (
              <article
                key={routine.id}
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4 ${
                  routine.isActive ? "" : "opacity-65"
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RoutineTypeIcon type={routine.routineType} />
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {routine.title}
                      </h2>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${ROUTINE_TYPE_BADGE[routine.routineType]}`}
                      >
                        {ROUTINE_TYPE_LABELS[routine.routineType]}
                      </span>
                      {!routine.isActive ? (
                        <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          Paused
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-muted)]">
                      {routine.targetTime ? (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="h-3 w-3" />
                          {routine.targetTime}
                        </span>
                      ) : null}
                      {routine.totalDurationMinutes > 0 ? (
                        <span>
                          {formatDurationMinutes(routine.totalDurationMinutes)}
                        </span>
                      ) : null}
                      <span className="font-mono">
                        {routine.completedStepsCount}/{routine.totalStepsCount}{" "}
                        steps ({pct}%)
                      </span>
                    </div>

                    {routine.habitTitle || routine.timeBlockTitle ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {routine.habitTitle ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                            <Flame className="h-2.5 w-2.5 text-amber-500" />
                            Habit: {routine.habitTitle}
                          </span>
                        ) : null}
                        {routine.timeBlockTitle ? (
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                            Block: {routine.timeBlockTitle}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busyKey === `all:${routine.id}`}
                      onClick={() => void handleCompleteAll(routine)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-60 ${
                        routine.isFullyCompleted
                          ? "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          : "bg-[var(--text-primary)] text-[var(--bg-surface)] hover:opacity-90"
                      }`}
                    >
                      {routine.isFullyCompleted ? (
                        <>
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </>
                      ) : (
                        <>
                          <CheckCheck className="h-3 w-3" />
                          Complete All
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoutine(routine);
                        setModalOpen(true);
                      }}
                      className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                      aria-label={`Edit ${routine.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(routine)}
                      className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                      aria-label={`Delete ${routine.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar & 7-Day Consistency Dots */}
                <div className="space-y-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        routine.isFullyCompleted
                          ? "bg-emerald-500/85 dark:bg-emerald-400/80"
                          : "bg-[var(--text-primary)]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      7-day consistency
                    </span>
                    <div className="flex items-center gap-1.5">
                      {routine.consistency7d.map((dot) => {
                        const partial =
                          !dot.isComplete && dot.completedCount > 0;
                        return (
                          <span
                            key={dot.dateKey}
                            title={`${formatISTDateKeyLabel(dot.dateKey)}: ${dot.completedCount}/${dot.totalSteps} steps`}
                            className={`h-2.5 w-2.5 rounded-full border ${
                              dot.isComplete
                                ? "border-emerald-500 bg-emerald-500"
                                : partial
                                  ? "border-amber-500 bg-amber-500/50"
                                  : "border-[var(--border-strong)] bg-[var(--bg-app)]"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Interactive Steps Checklist */}
                <ul className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)]">
                  {routine.steps.map((step) => {
                    const isBusy = busyKey === `step:${step.id}`;
                    return (
                      <li
                        key={step.id}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleStep(routine, step)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              step.isCompleted
                                ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {step.isCompleted ? (
                              <Check className="h-3 w-3" />
                            ) : null}
                          </span>
                          <span
                            className={`truncate text-xs ${
                              step.isCompleted
                                ? "text-[var(--text-muted)] line-through"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {step.title}
                          </span>
                        </button>
                        {step.durationMinutes !== null ? (
                          <span className="shrink-0 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            {step.durationMinutes}m
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      {/* Create/Edit Routine Modal */}
      <RoutineFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingRoutine(null);
        }}
        dateKey={dateKey}
        editingRoutine={editingRoutine}
        habitOptions={data.habitOptions}
        timeBlockOptions={data.timeBlockOptions}
        onSaved={() => loadDay(dateKey)}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => void handleDeleteRoutine()}
        loading={Boolean(busyKey?.startsWith("del:"))}
        title="Delete routine?"
        description={
          confirmDelete
            ? `This will permanently delete "${confirmDelete.title}" and its steps.`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
