"use client";

import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { QuickHabitModal } from "@/components/execution/Phase2QuickModals";
import { EXECUTION_UPDATED_EVENT } from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatISTDateKeyLabel, getISTWeekdayShort, getLastNDatesIST } from "@/lib/date";
import type { GoalOptionDTO } from "@/lib/services/goals";
import type { HabitDTO } from "@/lib/services/habits";

interface HabitsWorkspaceProps {
  initialHabits: HabitDTO[];
  initialGoals: GoalOptionDTO[];
  todayKey: string;
}

export function HabitsWorkspace({
  initialHabits,
  initialGoals,
  todayKey,
}: HabitsWorkspaceProps) {
  const [habits, setHabits] = useState<HabitDTO[]>(initialHabits);
  const [goals] = useState<GoalOptionDTO[]>(initialGoals);
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitDTO | null>(null);
  const [confirmDeleteHabit, setConfirmDeleteHabit] = useState<HabitDTO | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [expandedHeatmapId, setExpandedHeatmapId] = useState<string | null>(
    null,
  );

  const refreshHabits = useCallback(async () => {
    try {
      const response = await fetch("/api/habits", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { habits?: HabitDTO[] };
      if (data.habits) setHabits(data.habits);
    } catch {
      // Ignore transient error
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => {
      void refreshHabits();
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
  }, [refreshHabits]);

  const last7Days = useMemo(() => getLastNDatesIST(7, todayKey), [todayKey]);
  const last30Days = useMemo(() => getLastNDatesIST(30, todayKey), [todayKey]);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.isArchived),
    [habits],
  );
  const visibleHabits = useMemo(
    () => (showArchived ? habits : activeHabits),
    [activeHabits, habits, showArchived],
  );

  const summary = useMemo(() => {
    const total = activeHabits.length;
    const completedToday = activeHabits.filter((h) => h.todayCompleted).length;
    const avg7d =
      total > 0
        ? Math.round(
            activeHabits.reduce((sum, h) => sum + h.metrics.rate7d, 0) / total,
          )
        : 0;
    const avg30d =
      total > 0
        ? Math.round(
            activeHabits.reduce((sum, h) => sum + h.metrics.consistency30d, 0) /
              total,
          )
        : 0;
    const bestActiveStreak = activeHabits.reduce(
      (max, h) => Math.max(max, h.metrics.currentStreak),
      0,
    );
    return { total, completedToday, avg7d, avg30d, bestActiveStreak };
  }, [activeHabits]);

  async function logHabit(
    habit: HabitDTO,
    payload: {
      logDate: string;
      delta?: number;
      isCompleted?: boolean;
      completedCount?: number;
    },
  ) {
    const response = await fetch(`/api/habits/${habit.id}/log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) return;
    const data = (await response.json()) as { habit?: HabitDTO };
    if (data.habit) {
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? data.habit! : h)),
      );
    }
  }

  async function toggleArchive(habit: HabitDTO) {
    const response = await fetch(`/api/habits/${habit.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !habit.isArchived }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { habit?: HabitDTO };
    if (data.habit) {
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? data.habit! : h)),
      );
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteHabit) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/habits/${confirmDeleteHabit.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setHabits((prev) =>
          prev.filter((h) => h.id !== confirmDeleteHabit.id),
        );
        setConfirmDeleteHabit(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  function streakUnit(frequency: HabitDTO["frequency"]): string {
    return frequency === "DAILY" ? "d" : frequency === "WEEKLY" ? "w" : "m";
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">
            Execution / Habits
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Habits &amp; Streaks
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            aria-pressed={showArchived}
            className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            {showArchived ? "Hide Archived" : "Show Archived"}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
            className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Habit</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <span className="block text-xs text-[var(--text-muted)]">
            Completed Today
          </span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary.completedToday}/{summary.total}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <span className="block text-xs text-[var(--text-muted)]">
            7-Day Rate
          </span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary.avg7d}%
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <span className="block text-xs text-[var(--text-muted)]">
            30-Day Consistency
          </span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary.avg30d}%
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <span className="block text-xs text-[var(--text-muted)]">
            Top Active Streak
          </span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[var(--status-warn)] shrink-0" />
            <span>{summary.bestActiveStreak}</span>
          </p>
        </div>
      </section>

      {/* Habits Checklist + Interactive 7-Day Matrix */}
      {visibleHabits.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <div className="mx-auto w-9 h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] flex items-center justify-center text-[var(--text-muted)]">
            <Flame className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">
              No habits configured yet
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Create binary daily habits or multi-count trackers (e.g., 8
              glasses of water) to start tracking IST streaks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
            className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Habit</span>
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {/* Matrix Column Header (Desktop) */}
          <div className="hidden lg:grid grid-cols-[1fr_auto_240px_110px] items-center gap-4 px-4 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            <span>Habit</span>
            <span className="text-right">Today</span>
            <div className="grid grid-cols-7 gap-1 text-center">
              {last7Days.map((dateKey) => (
                <span key={dateKey} title={dateKey}>
                  {getISTWeekdayShort(dateKey).slice(0, 2)}
                </span>
              ))}
            </div>
            <span className="text-right">Actions</span>
          </div>

          {visibleHabits.map((habit) => {
            const isMultiCount = habit.targetCount > 1;
            const heatmapExpanded = expandedHeatmapId === habit.id;

            return (
              <section
                key={habit.id}
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3 ${
                  habit.isArchived ? "opacity-60" : ""
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_240px_110px] items-center gap-4">
                  {/* Habit Info & Today Checkbox */}
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      aria-label={
                        habit.todayCompleted
                          ? `Uncheck "${habit.title}" for today`
                          : `Complete "${habit.title}" for today`
                      }
                      onClick={() =>
                        void logHabit(habit, {
                          logDate: todayKey,
                          isCompleted: !habit.todayCompleted,
                        })
                      }
                      className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-md border shrink-0 transition-colors ${
                        habit.todayCompleted
                          ? "bg-[var(--accent-solid)] border-[var(--accent-solid)] text-[var(--accent-solid-fg)]"
                          : "border-[var(--border-strong)] bg-[var(--bg-app)] hover:border-[var(--text-primary)]"
                      }`}
                    >
                      {habit.todayCompleted && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm font-medium ${
                            habit.todayCompleted
                              ? "text-[var(--text-muted)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {habit.title}
                        </span>

                        <span className="inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
                          <Flame className="w-3 h-3 text-[var(--status-warn)]" />
                          <span>
                            {habit.metrics.currentStreak}
                            {streakUnit(habit.frequency)}
                          </span>
                        </span>

                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                          {habit.frequency.toLowerCase()} ·{" "}
                          {habit.metrics.consistency30d}% (30d)
                        </span>

                        {habit.goalTitle && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-[var(--accent-indigo)]/30 bg-[var(--accent-indigo)]/10 text-[var(--accent-indigo)]">
                            <Target className="w-2.5 h-2.5" />
                            <span>{habit.goalTitle}</span>
                          </span>
                        )}
                      </div>

                      {habit.description && (
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {habit.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Multi-count Counter or Status */}
                  <div className="flex items-center justify-between lg:justify-end gap-2">
                    <span className="lg:hidden text-xs text-[var(--text-muted)]">
                      Today:
                    </span>
                    {isMultiCount ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1">
                        <button
                          type="button"
                          aria-label={`Decrease "${habit.title}" count`}
                          disabled={habit.todayCount <= 0}
                          onClick={() =>
                            void logHabit(habit, {
                              logDate: todayKey,
                              delta: -1,
                            })
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-mono px-1 text-[var(--text-primary)] min-w-14 text-center">
                          {habit.todayCount}/{habit.targetCount}
                          {habit.unit ? ` ${habit.unit}` : ""}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase "${habit.title}" count`}
                          onClick={() =>
                            void logHabit(habit, {
                              logDate: todayKey,
                              delta: 1,
                            })
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        Best {habit.metrics.bestStreak}
                        {streakUnit(habit.frequency)}
                      </span>
                    )}
                  </div>

                  {/* Interactive 7-Day Backfill Matrix */}
                  <div className="grid grid-cols-7 gap-1">
                    {last7Days.map((dateKey) => {
                      const entry = habit.recentLogs[dateKey];
                      const done = entry?.isCompleted ?? false;
                      const partial =
                        !done && (entry?.completedCount ?? 0) > 0;
                      const dayLabel = formatISTDateKeyLabel(dateKey);

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() =>
                            void logHabit(habit, {
                              logDate: dateKey,
                              isCompleted: !done,
                            })
                          }
                          aria-label={`${habit.title} on ${dayLabel}: ${done ? "Completed" : "Not completed"}`}
                          title={`${dayLabel}: ${done ? "Completed" : partial ? `${entry?.completedCount}/${habit.targetCount}` : "Missed"} (click to toggle)`}
                          className={`h-7 rounded-md border text-[10px] font-mono flex items-center justify-center transition-colors ${
                            done
                              ? "bg-[var(--status-ok)]/20 border-[var(--status-ok)]/50 text-[var(--status-ok)]"
                              : partial
                                ? "bg-[var(--status-warn-bg)] border-[var(--status-warn)]/40 text-[var(--status-warn)]"
                                : "bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {done ? "✓" : dateKey.slice(8)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHeatmapId((prev) =>
                          prev === habit.id ? null : habit.id,
                        )
                      }
                      className="h-7 px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      30d
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit "${habit.title}"`}
                      onClick={() => {
                        setEditingHabit(habit);
                        setModalOpen(true);
                      }}
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={
                        habit.isArchived
                          ? `Restore "${habit.title}"`
                          : `Archive "${habit.title}"`
                      }
                      onClick={() => void toggleArchive(habit)}
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      {habit.isArchived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete "${habit.title}"`}
                      onClick={() => setConfirmDeleteHabit(habit)}
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 30-Day Consistency Heatmap */}
                {heatmapExpanded && (
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>30-Day IST Consistency Heatmap (click any day to toggle)</span>
                      <span className="font-mono">
                        7d: {habit.metrics.rate7d}% · 30d:{" "}
                        {habit.metrics.consistency30d}%
                      </span>
                    </div>
                    <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5">
                      {last30Days.map((dateKey) => {
                        const entry = habit.recentLogs[dateKey];
                        const done = entry?.isCompleted ?? false;
                        return (
                          <button
                            key={dateKey}
                            type="button"
                            title={`${formatISTDateKeyLabel(dateKey)}: ${done ? "Completed" : "Not completed"}`}
                            onClick={() =>
                              void logHabit(habit, {
                                logDate: dateKey,
                                isCompleted: !done,
                              })
                            }
                            className={`h-6 rounded border text-[10px] font-mono transition-colors ${
                              done
                                ? "bg-[var(--status-ok)]/25 border-[var(--status-ok)]/50 text-[var(--status-ok)]"
                                : "bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            {dateKey.slice(8)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <QuickHabitModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingHabit(null);
        }}
        goals={goals}
        editingHabit={editingHabit}
        onSaved={(saved) => {
          setHabits((prev) => {
            const exists = prev.some((h) => h.id === saved.id);
            return exists
              ? prev.map((h) => (h.id === saved.id ? saved : h))
              : [saved, ...prev];
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteHabit)}
        onClose={() => setConfirmDeleteHabit(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete habit?"
        description={
          confirmDeleteHabit
            ? `Permanently delete "${confirmDeleteHabit.title}" and all of its historical check-in logs?`
            : ""
        }
        confirmLabel="Delete Habit"
      />
    </div>
  );
}
