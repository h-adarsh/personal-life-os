"use client";

import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  QuickHealthMetricsModal,
  QuickWorkoutModal,
} from "@/components/execution/Phase3QuickModals";
import {
  EXECUTION_UPDATED_EVENT,
  notifyExecutionUpdated,
} from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { WorkoutType } from "@/db/schema/fitness";
import { addDaysToISTDateKey, formatISTDateKeyLabel } from "@/lib/date";
import type { FitnessDayData, WorkoutDTO } from "@/lib/services/fitness";

const WORKOUT_TYPE_LABELS: Record<WorkoutType, string> = {
  STRENGTH: "Strength",
  CARDIO: "Cardio",
  RUNNING: "Running",
  WALKING: "Walking",
  YOGA: "Yoga",
  MOBILITY: "Mobility",
  SPORTS: "Sports",
};

const WORKOUT_TYPE_BADGE: Record<WorkoutType, string> = {
  STRENGTH:
    "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  CARDIO: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  RUNNING:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  WALKING: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  YOGA: "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400",
  MOBILITY:
    "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  SPORTS:
    "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
};

const DAILY_WATER_TARGET_ML = 2000;
const DAILY_STEPS_TARGET = 8000;

function WeightSparkline({
  points,
}: {
  points: Array<{ dateKey: string; weightKg: number }>;
}) {
  if (points.length < 2) {
    return (
      <p className="mt-3 text-xs text-[var(--text-muted)]">
        Log at least 2 body-weight entries within 30 days to display trend.
      </p>
    );
  }

  const weights = points.map((p) => p.weightKg);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const span = Math.max(0.5, maxW - minW);
  const width = 280;
  const height = 64;
  const padX = 6;
  const padY = 8;

  const coords = points.map((point, index) => {
    const x =
      padX + (index / (points.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((point.weightKg - minW) / span) * (height - padY * 2);
    return { x, y, ...point };
  });

  const pathD = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const first = points[0];
  const last = points[points.length - 1];
  const delta = first && last ? Number((last.weightKg - first.weightKg).toFixed(1)) : 0;

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label="30-day body weight trend"
      >
        <path
          d={pathD}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-[var(--text-primary)]"
        />
        {coords.map((pt) => (
          <circle
            key={pt.dateKey}
            cx={pt.x.toFixed(1)}
            cy={pt.y.toFixed(1)}
            r="2.6"
            className="fill-[var(--text-primary)]"
          >
            <title>{`${formatISTDateKeyLabel(pt.dateKey)}: ${pt.weightKg} kg`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
        <span>
          {minW}–{maxW} kg range
        </span>
        <span>
          30d change: {delta > 0 ? `+${delta}` : delta} kg
        </span>
      </div>
    </div>
  );
}

interface FitnessWorkspaceProps {
  initialData: FitnessDayData;
}

export function FitnessWorkspace({ initialData }: FitnessWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<FitnessDayData>(initialData);
  const [dateKey, setDateKey] = useState(initialData.dateKey);
  const [loadingDay, setLoadingDay] = useState(false);

  // Vitals inline editing inputs
  const [stepsInput, setStepsInput] = useState(
    String(initialData.metrics.steps),
  );
  const [sleepHoursInput, setSleepHoursInput] = useState(
    initialData.metrics.sleepHours !== null
      ? String(initialData.metrics.sleepHours)
      : "",
  );
  const [sleepQualityInput, setSleepQualityInput] = useState<number | null>(
    initialData.metrics.sleepQuality,
  );
  const [weightInput, setWeightInput] = useState(
    initialData.metrics.weightKg !== null
      ? String(initialData.metrics.weightKg)
      : "",
  );

  // Modals & confirmations
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutDTO | null>(null);
  const [metricsModalOpen, setMetricsModalOpen] = useState(false);
  const [confirmDeleteWorkout, setConfirmDeleteWorkout] =
    useState<WorkoutDTO | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const syncMetricInputs = useCallback((nextData: FitnessDayData) => {
    setStepsInput(String(nextData.metrics.steps));
    setSleepHoursInput(
      nextData.metrics.sleepHours !== null
        ? String(nextData.metrics.sleepHours)
        : "",
    );
    setSleepQualityInput(nextData.metrics.sleepQuality);
    setWeightInput(
      nextData.metrics.weightKg !== null
        ? String(nextData.metrics.weightKg)
        : "",
    );
  }, []);

  const loadDay = useCallback(
    async (targetDateKey: string) => {
      setLoadingDay(true);
      try {
        const response = await fetch(
          `/api/fitness?date=${encodeURIComponent(targetDateKey)}`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const payload = (await response.json()) as FitnessDayData;
        if (payload && payload.dateKey) {
          setData(payload);
          syncMetricInputs(payload);
        }
      } finally {
        setLoadingDay(false);
      }
    },
    [syncMetricInputs],
  );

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

  async function patchMetrics(payload: Record<string, unknown>, key: string) {
    setBusyKey(key);
    setFeedback(null);
    try {
      const response = await fetch("/api/fitness/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metricDate: dateKey,
          ...payload,
        }),
      });
      const result = (await response.json()) as {
        syncedHydrationHabitTitle?: string | null;
      };
      if (response.ok) {
        if (result.syncedHydrationHabitTitle) {
          setFeedback(
            `Synced hydration habit "${result.syncedHydrationHabitTitle}".`,
          );
        }
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveSteps(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Math.max(0, Math.round(Number(stepsInput) || 0));
    await patchMetrics({ steps: parsed }, "steps-save");
  }

  async function handleSaveSleep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hours =
      sleepHoursInput.trim() === "" ? null : Number(sleepHoursInput);
    await patchMetrics(
      {
        sleepHours: hours,
        sleepQuality: sleepQualityInput,
      },
      "sleep-save",
    );
  }

  async function handleSaveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const weightKg = weightInput.trim() === "" ? null : Number(weightInput);
    await patchMetrics({ weightKg }, "weight-save");
  }

  async function handleToggleWorkoutStatus(workout: WorkoutDTO) {
    const nextStatus = workout.status === "COMPLETED" ? "PLANNED" : "COMPLETED";
    setBusyKey(`workout-toggle:${workout.id}`);
    setFeedback(null);
    try {
      const response = await fetch(`/api/fitness/workouts/${workout.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = (await response.json()) as {
        syncedHabitTitles?: string[];
      };
      if (response.ok) {
        if (nextStatus === "COMPLETED") {
          const synced: string[] = [];
          if (workout.timeBlockTitle) synced.push("linked time block");
          if (result.syncedHabitTitles && result.syncedHabitTitles.length > 0) {
            synced.push(
              `habit${result.syncedHabitTitles.length > 1 ? "s" : ""}: ${result.syncedHabitTitles.join(", ")}`,
            );
          }
          if (workout.goalTitle) synced.push(`goal "${workout.goalTitle}"`);
          setFeedback(
            synced.length > 0
              ? `Completed "${workout.title}" and synced ${synced.join(" · ")}.`
              : `Completed "${workout.title}".`,
          );
        }
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteWorkout() {
    if (!confirmDeleteWorkout) return;
    setBusyKey(`workout-del:${confirmDeleteWorkout.id}`);
    try {
      const response = await fetch(
        `/api/fitness/workouts/${confirmDeleteWorkout.id}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        setConfirmDeleteWorkout(null);
        notifyExecutionUpdated();
        await loadDay(dateKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  const waterProgressPct = useMemo(
    () =>
      Math.min(
        100,
        Math.round((data.metrics.waterMl / DAILY_WATER_TARGET_ML) * 100),
      ),
    [data.metrics.waterMl],
  );
  const stepsProgressPct = useMemo(
    () =>
      Math.min(100, Math.round((data.metrics.steps / DAILY_STEPS_TARGET) * 100)),
    [data.metrics.steps],
  );

  return (
    <div className="space-y-6">
      {/* Header & IST Date Selector */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Life &amp; Health / Phase 3
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <HeartPulse className="h-5 w-5 text-[var(--text-muted)]" />
            Fitness &amp; Vitality
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Daily steps, hydration, sleep, body weight, and structured workout logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => handleChangeDate(addDaysToISTDateKey(dateKey, -1))}
              className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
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
              className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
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
            aria-label="Select date"
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
          />

          <button
            type="button"
            onClick={() => setMetricsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-app)]"
          >
            Edit Vitals
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingWorkout(null);
              setWorkoutModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Workout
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

      {/* Today's Vitality Vitals Bar */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Steps */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Footprints className="h-3.5 w-3.5" />
              Steps
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {stepsProgressPct}% of {DAILY_STEPS_TARGET.toLocaleString("en-IN")}
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {data.metrics.steps.toLocaleString("en-IN")}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
            <div
              className="h-full rounded-full bg-emerald-500/80 transition-all dark:bg-emerald-400/75"
              style={{ width: `${stepsProgressPct}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busyKey === "steps-plus"}
              onClick={() =>
                void patchMetrics({ stepsDelta: 1000 }, "steps-plus")
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
            >
              +1,000
            </button>
            <form
              onSubmit={handleSaveSteps}
              className="ml-auto flex flex-wrap items-center gap-1 min-w-0"
            >
              <input
                type="number"
                min="0"
                step="100"
                value={stepsInput}
                onChange={(event) => setStepsInput(event.target.value)}
                aria-label="Steps count"
                className="w-20 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none"
              />
              <button
                type="submit"
                disabled={busyKey === "steps-save"}
                className="rounded bg-[var(--text-primary)] px-2 py-1 text-[11px] font-medium text-[var(--bg-surface)] disabled:opacity-60"
              >
                Set
              </button>
            </form>
          </div>
        </div>

        {/* Water Intake */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Droplets className="h-3.5 w-3.5 text-sky-500" />
              Water Intake
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {Math.floor(data.metrics.waterMl / 250)} / 8 glasses
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {data.metrics.waterMl.toLocaleString("en-IN")} ml
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
            <div
              className="h-full rounded-full bg-sky-500/80 transition-all dark:bg-sky-400/75"
              style={{ width: `${waterProgressPct}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busyKey === "water-250"}
              onClick={() =>
                void patchMetrics({ waterDeltaMl: 250 }, "water-250")
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
            >
              +250 ml
            </button>
            <button
              type="button"
              disabled={busyKey === "water-500"}
              onClick={() =>
                void patchMetrics({ waterDeltaMl: 500 }, "water-500")
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
            >
              +500 ml
            </button>
            {data.metrics.waterMl > 0 ? (
              <button
                type="button"
                disabled={busyKey === "water-minus"}
                onClick={() =>
                  void patchMetrics({ waterDeltaMl: -250 }, "water-minus")
                }
                className="ml-auto rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              >
                -250
              </button>
            ) : null}
          </div>
        </div>

        {/* Sleep */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Moon className="h-3.5 w-3.5 text-indigo-400" />
              Sleep
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {data.metrics.sleepQuality !== null
                ? `Quality ${data.metrics.sleepQuality}/5`
                : "Rate 1–5"}
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {data.metrics.sleepHours !== null
              ? `${data.metrics.sleepHours} hrs`
              : "Not logged"}
          </p>
          <form onSubmit={handleSaveSleep} className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="number"
                min="0"
                max="24"
                step="0.25"
                value={sleepHoursInput}
                onChange={(event) => setSleepHoursInput(event.target.value)}
                placeholder="7.5"
                aria-label="Sleep hours"
                className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none"
              />
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() =>
                      setSleepQualityInput((prev) => (prev === q ? null : q))
                    }
                    className={`h-6 w-6 rounded text-[11px] font-medium transition-colors ${
                      sleepQualityInput === q
                        ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={busyKey === "sleep-save"}
                className="ml-auto rounded bg-[var(--text-primary)] px-2 py-1 text-[11px] font-medium text-[var(--bg-surface)] disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </form>
        </div>

        {/* Body Weight & Sparkline */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Scale className="h-3.5 w-3.5" />
              Body Weight
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              30-day trend
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {data.metrics.weightKg !== null
              ? `${data.metrics.weightKg} kg`
              : "Not logged"}
          </p>
          <form
            onSubmit={handleSaveWeight}
            className="mt-2.5 flex flex-wrap items-center gap-1.5 min-w-0"
          >
            <input
              type="number"
              min="20"
              max="400"
              step="0.1"
              value={weightInput}
              onChange={(event) => setWeightInput(event.target.value)}
              placeholder="72.5 kg"
              aria-label="Weight in kilograms"
              className="w-24 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none"
            />
            <button
              type="submit"
              disabled={busyKey === "weight-save"}
              className="rounded bg-[var(--text-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--bg-surface)] disabled:opacity-60"
            >
              Save
            </button>
          </form>
          <WeightSparkline points={data.weightTrend} />
        </div>
      </section>

      {/* Weekly Fitness Summary */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              7-Day Fitness Summary
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Rolling 7 IST days ending{" "}
              {formatISTDateKeyLabel(data.dateKey, true)}
            </p>
          </div>
          <Activity className="h-4 w-4 text-[var(--text-muted)]" />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">
              Workouts Completed
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {data.weeklySummary.completedWorkouts}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">
              Active Minutes
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {data.weeklySummary.totalActiveMinutes} min
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Distance</p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {data.weeklySummary.totalDistanceKm} km
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">
              Avg Daily Steps
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {data.weeklySummary.avgDailySteps.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Avg Sleep</p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {data.weeklySummary.avgSleepHours !== null
                ? `${data.weeklySummary.avgSleepHours} hrs`
                : "—"}
            </p>
          </div>
        </div>
      </section>

      {/* Workout Planner & Logger */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Workouts for {formatISTDateKeyLabel(data.dateKey, true)}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Completing a workout syncs linked time blocks, active health habits, and goals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingWorkout(null);
              setWorkoutModalOpen(true);
            }}
            className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-app)]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Workout
          </button>
        </div>

        {data.workouts.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
            <Dumbbell className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              No workouts planned or logged for this date
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Plan a strength session, cardio run, or mobility routine with structured sets and reps.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.workouts.map((workout) => {
              const isCompleted = workout.status === "COMPLETED";
              const isBusy = busyKey === `workout-toggle:${workout.id}`;
              return (
                <article
                  key={workout.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm font-semibold ${
                            isCompleted
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {workout.title}
                        </h3>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${WORKOUT_TYPE_BADGE[workout.workoutType]}`}
                        >
                          {WORKOUT_TYPE_LABELS[workout.workoutType]}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                            isCompleted
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]"
                          }`}
                        >
                          {isCompleted ? "Completed" : "Planned"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {workout.durationMinutes} min
                        </span>
                        {workout.distanceKm !== null ? (
                          <span className="tabular-nums">
                            {workout.distanceKm} km
                          </span>
                        ) : null}
                        {workout.caloriesBurned !== null ? (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Flame className="h-3.5 w-3.5 text-amber-500" />
                            {workout.caloriesBurned} kcal
                          </span>
                        ) : null}
                        {workout.goalTitle ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[11px]">
                            <Sparkles className="h-3 w-3" />
                            {workout.goalTitle}
                          </span>
                        ) : null}
                        {workout.timeBlockTitle ? (
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[11px]">
                            Block: {workout.timeBlockTitle}
                          </span>
                        ) : null}
                      </div>

                      {workout.notes ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          {workout.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleWorkoutStatus(workout)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                          isCompleted
                            ? "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            : "bg-[var(--text-primary)] text-[var(--bg-surface)] hover:opacity-90"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        {isCompleted ? "Mark Planned" : "Complete Workout"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingWorkout(workout);
                          setWorkoutModalOpen(true);
                        }}
                        className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                        aria-label={`Edit ${workout.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteWorkout(workout)}
                        className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                        aria-label={`Delete ${workout.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {workout.exercises.length > 0 ? (
                    <div className="mt-3 overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                            <th className="px-3 py-1.5 font-medium">Exercise</th>
                            <th className="px-3 py-1.5 font-medium">Sets</th>
                            <th className="px-3 py-1.5 font-medium">Reps</th>
                            <th className="px-3 py-1.5 font-medium">Load</th>
                            <th className="px-3 py-1.5 font-medium">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {workout.exercises.map((ex) => (
                            <tr key={ex.id}>
                              <td className="px-3 py-1.5 font-medium text-[var(--text-primary)]">
                                {ex.exerciseName}
                              </td>
                              <td className="px-3 py-1.5 text-[var(--text-muted)] tabular-nums">
                                {ex.sets ?? "—"}
                              </td>
                              <td className="px-3 py-1.5 text-[var(--text-muted)] tabular-nums">
                                {ex.reps ?? "—"}
                              </td>
                              <td className="px-3 py-1.5 text-[var(--text-muted)] tabular-nums">
                                {ex.weightKg !== null ? `${ex.weightKg} kg` : "—"}
                              </td>
                              <td className="px-3 py-1.5 text-[var(--text-muted)] tabular-nums">
                                {ex.durationSeconds !== null
                                  ? `${ex.durationSeconds}s`
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      <QuickWorkoutModal
        open={workoutModalOpen}
        onClose={() => {
          setWorkoutModalOpen(false);
          setEditingWorkout(null);
        }}
        defaultDate={dateKey}
        editingWorkout={editingWorkout}
        goalOptions={data.goalOptions}
        timeBlockOptions={data.timeBlockOptions}
        onSaved={({ workout, syncedHabitTitles }) => {
          if (workout.status === "COMPLETED") {
            const synced: string[] = [];
            if (workout.timeBlockTitle) {
              synced.push(`time block "${workout.timeBlockTitle}"`);
            }
            if (syncedHabitTitles.length > 0) {
              synced.push(
                `habit${syncedHabitTitles.length > 1 ? "s" : ""}: ${syncedHabitTitles.join(", ")}`,
              );
            }
            if (workout.goalTitle) {
              synced.push(`goal "${workout.goalTitle}"`);
            }
            setFeedback(
              synced.length > 0
                ? `Completed "${workout.title}" and synced ${synced.join(" · ")}.`
                : `Completed "${workout.title}".`,
            );
          }
          void loadDay(dateKey);
        }}
      />

      <QuickHealthMetricsModal
        open={metricsModalOpen}
        onClose={() => setMetricsModalOpen(false)}
        defaultDate={dateKey}
        initialMetrics={data.metrics}
        onSaved={() => void loadDay(dateKey)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteWorkout)}
        onClose={() => setConfirmDeleteWorkout(null)}
        onConfirm={() => void handleDeleteWorkout()}
        loading={Boolean(busyKey?.startsWith("workout-del:"))}
        title="Delete workout?"
        description={
          confirmDeleteWorkout
            ? `This will permanently delete "${confirmDeleteWorkout.title}" and its exercise logs.`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
