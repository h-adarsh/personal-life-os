"use client";

import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  HeartPulse,
  ListChecks,
  Minus,
  Plus,
  Repeat,
  ShoppingBasket,
  Smile,
  Target,
  Utensils,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SystemHealthBadge } from "@/components/dashboard/SystemHealthBadge";
import {
  QuickGoalModal,
  QuickHabitModal,
} from "@/components/execution/Phase2QuickModals";
import {
  QuickTransactionModal,
  QuickWorkoutModal,
} from "@/components/execution/Phase3QuickModals";
import {
  QuickGroceryModal,
  QuickMealPlanModal,
} from "@/components/execution/Phase4QuickModals";
import { QuickJournalModal } from "@/components/execution/Phase5QuickModals";
import {
  EXECUTION_UPDATED_EVENT,
  QuickTaskModal,
  QuickTimeBlockModal,
  notifyExecutionUpdated,
} from "@/components/execution/QuickCreateModals";
import { formatINRFromPaise } from "@/lib/currency";
import {
  formatDurationMinutes,
  formatISTDateKeyLabel,
  formatMinutesTo12h,
} from "@/lib/date";
import { MEAL_SLOT_LABELS } from "@/lib/meals-labels";
import type { HomeDashboardData } from "@/lib/services/dashboard";
import type { TaskDTO } from "@/lib/services/execution";
import type { HabitDTO } from "@/lib/services/habits";

interface HomeDashboardProps {
  initialData: HomeDashboardData;
  greeting: string;
  firstName: string;
  istDateLabel: string;
  istTimeLabel: string;
  healthInitial: {
    status: "ok" | "degraded";
    latencyMs: number;
    uptimeSeconds: number;
  };
}

export function HomeDashboard({
  initialData,
  greeting,
  firstName,
  istDateLabel,
  istTimeLabel,
  healthInitial,
}: HomeDashboardProps) {
  const [data, setData] = useState<HomeDashboardData>(initialData);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickBlockOpen, setQuickBlockOpen] = useState(false);
  const [quickHabitOpen, setQuickHabitOpen] = useState(false);
  const [quickGoalOpen, setQuickGoalOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [quickWorkoutOpen, setQuickWorkoutOpen] = useState(false);
  const [quickGroceryOpen, setQuickGroceryOpen] = useState(false);
  const [quickMealOpen, setQuickMealOpen] = useState(false);
  const [quickReflectionOpen, setQuickReflectionOpen] = useState(false);
  const [addingWater, setAddingWater] = useState(false);

  const refreshDashboard = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as HomeDashboardData;
      setData(payload);
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => {
      void refreshDashboard();
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
  }, [refreshDashboard]);

  async function toggleTask(task: TaskDTO) {
    const response = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    if (response.ok) {
      notifyExecutionUpdated();
      await refreshDashboard();
    }
  }

  async function logHabit(
    habit: HabitDTO,
    opts: { isCompleted?: boolean; delta?: number },
  ) {
    const response = await fetch(`/api/habits/${habit.id}/log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        logDate: data.todayKey,
        ...opts,
      }),
    });
    if (response.ok) {
      notifyExecutionUpdated();
      await refreshDashboard();
    }
  }

  async function addWater250ml() {
    setAddingWater(true);
    try {
      const response = await fetch("/api/fitness/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metricDate: data.todayKey,
          waterDeltaMl: 250,
        }),
      });
      if (response.ok) {
        notifyExecutionUpdated();
        await refreshDashboard();
      }
    } finally {
      setAddingWater(false);
    }
  }

  const nextOrCurrentBlock = useMemo(() => {
    const nowMin = data.currentMinuteIST;
    const active = data.todayBlocks.find(
      (b) =>
        b.status === "PENDING" &&
        b.startMinute <= nowMin &&
        b.endMinute > nowMin,
    );
    if (active) return { block: active, isLive: true };

    const upcoming = data.todayBlocks.find(
      (b) => b.status === "PENDING" && b.startMinute >= nowMin,
    );
    if (upcoming) return { block: upcoming, isLive: false };

    return null;
  }, [data.currentMinuteIST, data.todayBlocks]);

  return (
    <div className="space-y-7">
      {/* Header: Greeting, IST Timestamp, System Health */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {istDateLabel} · {istTimeLabel} IST
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {greeting}, {firstName}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Life at a glance · Press{" "}
            <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
              ⌘K
            </kbd>{" "}
            anywhere to jump or create.
          </p>
        </div>

        <SystemHealthBadge
          initialStatus={healthInitial.status}
          initialLatencyMs={healthInitial.latencyMs}
          initialUptimeSeconds={healthInitial.uptimeSeconds}
        />
      </header>

      {/* Quick-Add Action Bar */}
      <section aria-label="Quick actions" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setQuickTaskOpen(true)}
          className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Task</span>
        </button>
        <button
          type="button"
          onClick={() => setQuickBlockOpen(true)}
          className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>Time Block</span>
        </button>
        <button
          type="button"
          onClick={() => setQuickHabitOpen(true)}
          className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>Log Habit</span>
        </button>
        <button
          type="button"
          onClick={() => setQuickGoalOpen(true)}
          className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>Goal</span>
        </button>
      </section>

      {/* 4 Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/tasks"
          prefetch={false}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)] transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Today&apos;s Tasks</span>
            <ListChecks className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {data.kpis.todayTasksCompleted}/{data.kpis.todayTasksTotal}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {data.priorityTasks.length} pending priority
          </p>
        </Link>

        <Link
          href="/habits"
          prefetch={false}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)] transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Daily Habits</span>
            <Flame className="w-3.5 h-3.5 text-[var(--status-warn)]" />
          </div>
          <p className="text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {data.kpis.dailyHabitRate}%
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Top streak: {data.kpis.topStreak}d
          </p>
        </Link>

        <Link
          href="/planner"
          prefetch={false}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)] transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Time Blocked</span>
            <CalendarClock className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {formatDurationMinutes(data.kpis.plannedMinutesToday)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {data.todayBlocks.length} blocks today
          </p>
        </Link>

        <Link
          href="/goals"
          prefetch={false}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)] transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Active Goals</span>
            <Target className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {data.kpis.activeGoalsAvgPercent}%
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {data.kpis.activeGoalsCount} active goals
          </p>
        </Link>
      </section>

      {/* Today's Schedule & Next Up */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[var(--text-muted)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Today&apos;s Schedule &amp; Next Up
            </h2>
          </div>
          <Link
            href="/planner"
            prefetch={false}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
          >
            <span>Open Planner</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {nextOrCurrentBlock ? (
          <div className="rounded-lg border border-[var(--accent-indigo)]/30 bg-[var(--accent-indigo)]/[0.06] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--accent-indigo)]/15 text-[var(--accent-indigo)]">
                  {nextOrCurrentBlock.isLive ? "Now" : "Next Up"}
                </span>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {formatMinutesTo12h(nextOrCurrentBlock.block.startMinute)} –{" "}
                  {formatMinutesTo12h(nextOrCurrentBlock.block.endMinute)}
                </span>
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {nextOrCurrentBlock.block.title}
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
              {nextOrCurrentBlock.block.category}
            </span>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            No upcoming pending blocks on today&apos;s timeline.{" "}
            <button
              type="button"
              onClick={() => setQuickBlockOpen(true)}
              className="text-[var(--text-primary)] underline"
            >
              Schedule a focus block
            </button>
            .
          </p>
        )}

        {data.todayBlocks.length > 0 && (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
            {data.todayBlocks.slice(0, 6).map((blk) => (
              <li
                key={blk.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p
                    className={`font-medium truncate ${
                      blk.status === "COMPLETED"
                        ? "line-through text-[var(--text-muted)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {blk.title}
                  </p>
                  <p className="text-[10px] font-mono text-[var(--text-muted)]">
                    {formatMinutesTo12h(blk.startMinute)} –{" "}
                    {formatMinutesTo12h(blk.endMinute)}
                  </p>
                </div>
                {blk.status === "COMPLETED" && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-ok)] shrink-0" />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Two Interactive Widgets: Priority Tasks + Today's Habits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Priority Pending Tasks */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Priority Pending Tasks
            </h2>
            <Link
              href="/tasks"
              prefetch={false}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              <span>All Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data.priorityTasks.length === 0 ? (
            <div className="py-8 text-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-muted)]">
              Inbox clear for today. Add a task above or in Tasks.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
              {data.priorityTasks.map((task) => {
                const isOverdue = Boolean(
                  task.dueDate && task.dueDate < data.todayKey,
                );
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleTask(task)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
                    >
                      <span className="flex items-center justify-center w-4 h-4 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] group-hover:border-[var(--text-primary)] shrink-0">
                        <Check className="w-3 h-3 opacity-0 group-hover:opacity-40" />
                      </span>
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {task.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono">
                      {task.dueDate && (
                        <span
                          className={
                            isOverdue
                              ? "text-[var(--status-err)]"
                              : "text-[var(--text-muted)]"
                          }
                        >
                          {task.dueDate === data.todayKey
                            ? "Today"
                            : formatISTDateKeyLabel(task.dueDate)}
                        </span>
                      )}
                      <span
                        className={
                          task.priority === "HIGH"
                            ? "text-[var(--status-err)] font-semibold"
                            : "text-[var(--text-muted)]"
                        }
                      >
                        {task.priority}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Today's Habits */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Today&apos;s Habits
            </h2>
            <Link
              href="/habits"
              prefetch={false}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              <span>All Habits</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data.todayHabits.length === 0 ? (
            <div className="py-8 text-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-muted)]">
              No active habits yet. Create one to start tracking streaks.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
              {data.todayHabits.map((habit) => {
                const multi = habit.targetCount > 1;
                return (
                  <li
                    key={habit.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void logHabit(habit, {
                          isCompleted: !habit.todayCompleted,
                        })
                      }
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`flex items-center justify-center w-4 h-4 rounded border shrink-0 transition-colors ${
                          habit.todayCompleted
                            ? "bg-[var(--accent-solid)] border-[var(--accent-solid)] text-[var(--accent-solid-fg)]"
                            : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        {habit.todayCompleted && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-xs font-medium truncate ${
                          habit.todayCompleted
                            ? "line-through text-[var(--text-muted)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {habit.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {multi && (
                        <div className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] font-mono">
                          <button
                            type="button"
                            aria-label={`Decrease ${habit.title}`}
                            onClick={() => void logHabit(habit, { delta: -1 })}
                            className="px-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span>
                            {habit.todayCount}/{habit.targetCount}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${habit.title}`}
                            onClick={() => void logHabit(habit, { delta: 1 })}
                            className="px-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono text-[var(--text-muted)]">
                        <Flame className="w-3 h-3 text-[var(--status-warn)]" />
                        <span>{habit.metrics.currentStreak}d</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Finance & Vitality Snapshots (Phase 3) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Finance Snapshot
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuickExpenseOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              >
                <Plus className="w-3 h-3" />
                Expense
              </button>
              <Link
                href="/finance"
                prefetch={false}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
              >
                <span>Open</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                Today&apos;s Spend
              </p>
              <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] font-mono tabular-nums">
                {formatINRFromPaise(data.financeSnapshot.todaySpendPaise)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                Month Spend {data.financeSnapshot.monthBudgetPaise !== null ? "vs. Budget" : ""}
              </p>
              <p className="mt-1 text-lg font-semibold text-[var(--text-primary)] font-mono tabular-nums">
                {formatINRFromPaise(data.financeSnapshot.monthSpendPaise)}
              </p>
              {data.financeSnapshot.monthBudgetPaise !== null ? (
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  of {formatINRFromPaise(data.financeSnapshot.monthBudgetPaise)} cap
                </p>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  Income {formatINRFromPaise(data.financeSnapshot.monthIncomePaise)}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[var(--text-muted)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Vitality Snapshot
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={addingWater}
                onClick={() => void addWater250ml()}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors disabled:opacity-60"
              >
                <Droplets className="w-3 h-3 text-sky-500" />
                +250ml Water
              </button>
              <button
                type="button"
                onClick={() => setQuickWorkoutOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              >
                <Dumbbell className="w-3 h-3" />
                + Workout
              </button>
              <Link
                href="/fitness"
                prefetch={false}
                className="ml-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
              >
                <span>Open</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <p className="text-[11px] text-[var(--text-muted)]">Water</p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] font-mono tabular-nums">
                {data.vitalitySnapshot.waterMl} ml
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <p className="text-[11px] text-[var(--text-muted)]">Steps</p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] font-mono tabular-nums">
                {data.vitalitySnapshot.steps.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <p className="text-[11px] text-[var(--text-muted)]">Sleep</p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] font-mono tabular-nums">
                {data.vitalitySnapshot.sleepHours !== null
                  ? `${data.vitalitySnapshot.sleepHours}h`
                  : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <p className="text-[11px] text-[var(--text-muted)]">Workout</p>
              <p className="mt-1 text-xs font-semibold text-[var(--text-primary)] truncate">
                {data.vitalitySnapshot.workoutsCompletedToday > 0
                  ? `${data.vitalitySnapshot.workoutsCompletedToday} done`
                  : data.vitalitySnapshot.workoutsPlannedToday > 0
                    ? `${data.vitalitySnapshot.workoutsPlannedToday} planned`
                    : "None today"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Operations Strip (Phase 4) */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 text-[var(--text-muted)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Daily Operations
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickMealOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <Utensils className="w-3 h-3" />
              + Meal
            </button>
            <button
              type="button"
              onClick={() => setQuickGroceryOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <ShoppingBasket className="w-3 h-3" />
              + Grocery
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Routines Progress */}
          <Link
            href="/routines"
            prefetch={false}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 hover:border-[var(--border-strong)] transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Routines</span>
              <span className="font-mono">
                {data.dailyOperationsSnapshot.routineStepsCompleted}/
                {data.dailyOperationsSnapshot.routineStepsTotal} steps
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {data.dailyOperationsSnapshot.routinesCompletedCount}/
              {data.dailyOperationsSnapshot.routinesTotalCount} completed
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono">
              Morning {data.dailyOperationsSnapshot.morningStepsCompleted}/
              {data.dailyOperationsSnapshot.morningStepsTotal} · Night{" "}
              {data.dailyOperationsSnapshot.nightStepsCompleted}/
              {data.dailyOperationsSnapshot.nightStepsTotal}
            </p>
          </Link>

          {/* Today's Planned Meals */}
          <Link
            href="/meals"
            prefetch={false}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 hover:border-[var(--border-strong)] transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Today&apos;s Meals</span>
              <span className="font-mono">
                {data.dailyOperationsSnapshot.todayMeals.length}/4 planned
              </span>
            </div>
            {data.dailyOperationsSnapshot.todayMeals.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No meals planned for today yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {data.dailyOperationsSnapshot.todayMeals.map((meal) => (
                  <span
                    key={meal.slot}
                    className={`rounded border px-1.5 py-0.5 text-[10px] ${
                      meal.isLogged
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    {MEAL_SLOT_LABELS[meal.slot]}: {meal.title}
                  </span>
                ))}
              </div>
            )}
          </Link>

          {/* Pending Groceries */}
          <Link
            href="/meals"
            prefetch={false}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 hover:border-[var(--border-strong)] transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Pending Groceries</span>
              <ShoppingBasket className="w-3.5 h-3.5" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)] font-mono tabular-nums">
              {data.dailyOperationsSnapshot.pendingGroceriesCount} items
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              Est.{" "}
              {formatINRFromPaise(
                data.dailyOperationsSnapshot.pendingGroceriesEstimatedPaise,
              )}
            </p>
          </Link>
        </div>
      </section>

      {/* Reflection & Telemetry Pulse (Phase 5) */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--text-muted)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Reflection &amp; Telemetry Pulse
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickReflectionOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <Plus className="w-3 h-3" />
              Log Today&apos;s Reflection
            </button>
            <span className="text-[11px] text-[var(--text-muted)] font-mono px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)]">
              6/6 Phases Active
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link
            href="/journal"
            prefetch={false}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 hover:border-[var(--border-strong)] transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Smile className="w-3.5 h-3.5" />
                Today&apos;s Check-In
              </span>
              <span>Journal →</span>
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {data.telemetrySnapshot.hasTodayReflection
                ? (data.telemetrySnapshot.latestTodayReflectionTitle ??
                  "Reflection logged")
                : "No reflection logged today"}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] font-mono">
              Mood{" "}
              {data.telemetrySnapshot.todayMoodScore !== null
                ? `${data.telemetrySnapshot.todayMoodScore}/5`
                : "—"}{" "}
              · Energy{" "}
              {data.telemetrySnapshot.todayEnergyScore !== null
                ? `${data.telemetrySnapshot.todayEnergyScore}/5`
                : "—"}
            </p>
          </Link>

          <Link
            href="/analytics"
            prefetch={false}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 hover:border-[var(--border-strong)] transition-colors space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <BarChart3 className="w-3.5 h-3.5" />
                7-Day Life Consistency
              </span>
              <span>Analytics →</span>
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)] font-mono tabular-nums flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-500" />
              {data.telemetrySnapshot.weeklyLifeConsistencyPercent}%
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Weighted Tasks, Habits, Routines &amp; Workouts telemetry
            </p>
          </Link>
        </div>
      </section>

      {/* Quick Create Modals */}
      <QuickTaskModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
      />
      <QuickTimeBlockModal
        open={quickBlockOpen}
        onClose={() => setQuickBlockOpen(false)}
      />
      <QuickHabitModal
        open={quickHabitOpen}
        onClose={() => setQuickHabitOpen(false)}
      />
      <QuickGoalModal
        open={quickGoalOpen}
        onClose={() => setQuickGoalOpen(false)}
      />
      <QuickTransactionModal
        open={quickExpenseOpen}
        onClose={() => setQuickExpenseOpen(false)}
        defaultType="EXPENSE"
        defaultDate={data.todayKey}
      />
      <QuickWorkoutModal
        open={quickWorkoutOpen}
        onClose={() => setQuickWorkoutOpen(false)}
        defaultDate={data.todayKey}
      />
      <QuickGroceryModal
        open={quickGroceryOpen}
        onClose={() => setQuickGroceryOpen(false)}
      />
      <QuickMealPlanModal
        open={quickMealOpen}
        onClose={() => setQuickMealOpen(false)}
        defaultDate={data.todayKey}
      />
      <QuickJournalModal
        open={quickReflectionOpen}
        onClose={() => setQuickReflectionOpen(false)}
        defaultType="DAILY_REFLECTION"
        defaultDate={data.todayKey}
      />
    </div>
  );
}
