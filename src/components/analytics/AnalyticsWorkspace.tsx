"use client";

import {
  Activity,
  BarChart3,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Smile,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EXECUTION_UPDATED_EVENT } from "@/components/execution/QuickCreateModals";
import { EXPENSE_CATEGORY_LABELS, formatINRFromPaise } from "@/lib/currency";
import { formatISTDateKeyLabel } from "@/lib/date";
import type {
  AnalyticsDashboardData,
  AnalyticsWindowDays,
} from "@/lib/services/analytics";

const HEATMAP_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "border-[var(--border-subtle)] bg-[var(--bg-app)]",
  1: "border-emerald-500/25 bg-emerald-500/20",
  2: "border-emerald-500/40 bg-emerald-500/40",
  3: "border-emerald-500/60 bg-emerald-500/65",
  4: "border-emerald-500 bg-emerald-500",
};

interface AnalyticsWorkspaceProps {
  initialData: AnalyticsDashboardData;
}

export function AnalyticsWorkspace({ initialData }: AnalyticsWorkspaceProps) {
  const [data, setData] = useState<AnalyticsDashboardData>(initialData);
  const [windowDays, setWindowDays] = useState<AnalyticsWindowDays>(
    initialData.windowDays,
  );
  const [loading, setLoading] = useState(false);

  const loadWindow = useCallback(async (targetWindow: AnalyticsWindowDays) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/analytics?window=${targetWindow}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as AnalyticsDashboardData;
      if (payload && payload.summary) {
        setData(payload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleSync = () => {
      void loadWindow(windowDays);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(EXECUTION_UPDATED_EVENT, handleSync);
  }, [loadWindow, windowDays]);

  function handleSelectWindow(days: AnalyticsWindowDays) {
    setWindowDays(days);
    void loadWindow(days);
  }

  const maxTasks = useMemo(
    () =>
      Math.max(
        1,
        ...data.dailyVelocity.map((point) => point.tasksCompleted),
      ),
    [data.dailyVelocity],
  );
  const maxFocusHours = useMemo(
    () =>
      Math.max(1, ...data.dailyVelocity.map((point) => point.focusHours)),
    [data.dailyVelocity],
  );
  const maxCashflowPaise = useMemo(
    () =>
      Math.max(
        1,
        ...data.cashflowSeries.map((c) =>
          Math.max(c.incomePaise, c.expensePaise),
        ),
      ),
    [data.cashflowSeries],
  );

  // Show up to 30 recent bars cleanly in daily charts even when 90d is selected
  const visibleVelocity = useMemo(
    () =>
      data.dailyVelocity.length > 30
        ? data.dailyVelocity.slice(-30)
        : data.dailyVelocity,
    [data.dailyVelocity],
  );
  const visibleVitalityMood = useMemo(
    () =>
      data.vitalityMoodSeries.length > 30
        ? data.vitalityMoodSeries.slice(-30)
        : data.vitalityMoodSeries,
    [data.vitalityMoodSeries],
  );
  const visibleCashflow = useMemo(
    () =>
      data.cashflowSeries.length > 30
        ? data.cashflowSeries.slice(-30)
        : data.cashflowSeries,
    [data.cashflowSeries],
  );

  return (
    <div className="space-y-6">
      {/* Header & Window Selector */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Reflection &amp; Insights / Phase 5
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <BarChart3 className="h-5 w-5 text-[var(--text-muted)]" />
            Personal Analytics &amp; Telemetry
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Cross-module trends in IST ({formatISTDateKeyLabel(data.startKey)} –{" "}
            {formatISTDateKeyLabel(data.todayKey, true)}).
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {([7, 30, 90] as const).map((days) => {
            const active = windowDays === days;
            return (
              <button
                key={days}
                type="button"
                disabled={loading}
                onClick={() => handleSelectWindow(days)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Last {days}d
              </button>
            );
          })}
        </div>
      </header>

      {/* Executive Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Life Balance Score</span>
            <Activity className="h-4 w-4" />
          </div>
          <p className="text-2xl font-semibold font-mono text-[var(--text-primary)] tabular-nums">
            {data.summary.lifeBalanceScore}%
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Tasks {data.summary.taskCompletionRate}% · Habits{" "}
            {data.summary.habitConsistencyRate}% · Routines{" "}
            {data.summary.routineConsistencyRate}%
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Focus &amp; Execution</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-2xl font-semibold font-mono text-[var(--text-primary)] tabular-nums">
            {data.summary.totalFocusHours}h
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {data.summary.plannedFocusHours}h planned ·{" "}
            {data.summary.tasksCompletedCount} tasks completed
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Net Savings Rate</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              data.summary.netSavingsPaise >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {data.summary.savingsRatePercent}%
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            Net {formatINRFromPaise(data.summary.netSavingsPaise)} (Out{" "}
            {formatINRFromPaise(data.summary.totalExpensePaise)})
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Mood, Energy &amp; Sleep</span>
            <Smile className="h-4 w-4" />
          </div>
          <p className="text-2xl font-semibold font-mono text-[var(--text-primary)] tabular-nums">
            {data.summary.avgMoodScore !== null
              ? `${data.summary.avgMoodScore}/5`
              : "—"}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Energy{" "}
            {data.summary.avgEnergyScore !== null
              ? `${data.summary.avgEnergyScore}/5`
              : "—"}{" "}
            · Sleep{" "}
            {data.summary.avgSleepHours !== null
              ? `${data.summary.avgSleepHours}h`
              : "—"}
          </p>
        </div>
      </section>

      {/* Row 1: Execution Velocity + 30-Day Consistency Heatmap */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* 1. Execution Velocity */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Execution Velocity
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Daily tasks completed vs. focus hours ({visibleVelocity.length}d
                view)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[var(--text-primary)]" />
                Tasks
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-sky-500/80" />
                Focus hrs
              </span>
            </div>
          </div>

          <div className="flex h-36 items-end gap-1 border-b border-[var(--border-subtle)] pb-1">
            {visibleVelocity.map((pt) => {
              const taskPct =
                pt.tasksCompleted > 0
                  ? Math.max(8, Math.round((pt.tasksCompleted / maxTasks) * 100))
                  : 0;
              const focusPct =
                pt.focusHours > 0
                  ? Math.max(
                      8,
                      Math.round((pt.focusHours / maxFocusHours) * 100),
                    )
                  : 0;
              return (
                <div
                  key={pt.dateKey}
                  title={`${formatISTDateKeyLabel(pt.dateKey)}: ${pt.tasksCompleted} tasks · ${pt.focusHours}h focus`}
                  className="flex h-full flex-1 items-end justify-center gap-0.5"
                >
                  <div
                    className="w-1/2 rounded-t bg-[var(--text-primary)]"
                    style={{
                      height: taskPct > 0 ? `${taskPct}%` : "2px",
                      opacity: taskPct > 0 ? 1 : 0.15,
                    }}
                  />
                  <div
                    className="w-1/2 rounded-t bg-sky-500/80"
                    style={{
                      height: focusPct > 0 ? `${focusPct}%` : "2px",
                      opacity: focusPct > 0 ? 1 : 0.15,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
            <span>
              {visibleVelocity[0]
                ? formatISTDateKeyLabel(visibleVelocity[0].dateKey)
                : ""}
            </span>
            <span>
              {visibleVelocity[visibleVelocity.length - 1]
                ? formatISTDateKeyLabel(
                    visibleVelocity[visibleVelocity.length - 1]!.dateKey,
                  )
                : ""}
            </span>
          </div>
        </section>

        {/* 2. 30-Day Consistency Heatmap */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                30-Day Consistency Heatmap
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Combined Habits + Routines + Workouts intensity
              </p>
            </div>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>

          <div className="grid grid-cols-10 gap-1.5">
            {data.heatmap30d.map((day) => (
              <div
                key={day.dateKey}
                title={`${formatISTDateKeyLabel(day.dateKey)}: ${day.habitsCompleted} habits · ${day.routinesCompleted} routines · ${day.workoutsCompleted} workouts`}
                className={`aspect-square rounded border transition-colors ${HEATMAP_STYLES[day.intensityLevel]}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>
              Workout adherence: {data.summary.workoutAdherenceRate}% (
              {data.summary.workoutsCompletedCount} done)
            </span>
            <div className="flex items-center gap-1">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={`h-2.5 w-2.5 rounded-sm border ${HEATMAP_STYLES[lvl]}`}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Vitality & Mood Correlation + Financial Cashflow */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* 3. Vitality & Mood Correlation */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Vitality &amp; Mood Correlation
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Sleep hours vs. Journal Mood &amp; Energy + Workouts
              </p>
            </div>
            <HeartPulse className="h-4 w-4 text-[var(--text-muted)]" />
          </div>

          <div className="flex h-36 items-end gap-1 border-b border-[var(--border-subtle)] pb-1">
            {visibleVitalityMood.map((pt) => {
              const sleepPct =
                pt.sleepHours !== null
                  ? Math.min(100, Math.round((pt.sleepHours / 10) * 100))
                  : 0;
              const moodPct =
                pt.moodScore !== null
                  ? Math.round((pt.moodScore / 5) * 100)
                  : 0;
              return (
                <div
                  key={pt.dateKey}
                  title={`${formatISTDateKeyLabel(pt.dateKey)}: Sleep ${pt.sleepHours ?? "—"}h · Mood ${pt.moodScore ?? "—"}/5 · Workouts ${pt.workoutsCount}`}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-0.5"
                >
                  {pt.workoutsCount > 0 ? (
                    <Dumbbell className="h-2.5 w-2.5 text-emerald-500 shrink-0" />
                  ) : null}
                  <div className="flex w-full flex-1 items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 rounded-t bg-indigo-500/75"
                      style={{
                        height: sleepPct > 0 ? `${Math.max(8, sleepPct)}%` : "2px",
                        opacity: sleepPct > 0 ? 1 : 0.15,
                      }}
                    />
                    <div
                      className="w-1/2 rounded-t bg-amber-500/80"
                      style={{
                        height: moodPct > 0 ? `${Math.max(8, moodPct)}%` : "2px",
                        opacity: moodPct > 0 ? 1 : 0.15,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-indigo-500/75" />
                Sleep (h)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-amber-500/80" />
                Mood (/5)
              </span>
              <span className="inline-flex items-center gap-1">
                <Dumbbell className="h-3 w-3 text-emerald-500" />
                Workout
              </span>
            </div>
            <span>{data.summary.journalEntriesCount} journal entries</span>
          </div>
        </section>

        {/* 4. Financial Cashflow & Category Split */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Financial Cashflow &amp; Category Split
              </h2>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                In {formatINRFromPaise(data.summary.totalIncomePaise)} · Out{" "}
                {formatINRFromPaise(data.summary.totalExpensePaise)}
              </p>
            </div>
            <Wallet className="h-4 w-4 text-[var(--text-muted)]" />
          </div>

          <div className="flex h-24 items-end gap-1 border-b border-[var(--border-subtle)] pb-1">
            {visibleCashflow.map((pt) => {
              const inPct =
                pt.incomePaise > 0
                  ? Math.max(8, Math.round((pt.incomePaise / maxCashflowPaise) * 100))
                  : 0;
              const outPct =
                pt.expensePaise > 0
                  ? Math.max(
                      8,
                      Math.round((pt.expensePaise / maxCashflowPaise) * 100),
                    )
                  : 0;
              return (
                <div
                  key={pt.dateKey}
                  title={`${formatISTDateKeyLabel(pt.dateKey)}: In ${formatINRFromPaise(pt.incomePaise)} · Out ${formatINRFromPaise(pt.expensePaise)}`}
                  className="flex h-full flex-1 items-end justify-center gap-0.5"
                >
                  <div
                    className="w-1/2 rounded-t bg-emerald-500/80"
                    style={{
                      height: inPct > 0 ? `${inPct}%` : "2px",
                      opacity: inPct > 0 ? 1 : 0.15,
                    }}
                  />
                  <div
                    className="w-1/2 rounded-t bg-rose-500/80"
                    style={{
                      height: outPct > 0 ? `${outPct}%` : "2px",
                      opacity: outPct > 0 ? 1 : 0.15,
                    }}
                  />
                </div>
              );
            })}
          </div>

          {data.topExpenseCategories.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No expense transactions recorded in this window.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {data.topExpenseCategories.slice(0, 4).map((cat) => (
                <div
                  key={cat.category}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--text-primary)]">
                      {EXPENSE_CATEGORY_LABELS[cat.category]}
                    </span>
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">
                      {cat.sharePercent}%
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatINRFromPaise(cat.amountPaise)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Goal Horizon Progress */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[var(--text-muted)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Goal Horizon Progress
            </h2>
          </div>
          <Link
            href="/goals"
            prefetch={false}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Manage Goals →
          </Link>
        </div>

        {data.goalsProgress.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No active or completed goals created yet.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.goalsProgress.map((goal) => (
              <div
                key={goal.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {goal.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {goal.horizon} · {goal.category}
                      {goal.targetDate
                        ? ` · Target ${formatISTDateKeyLabel(goal.targetDate, true)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    {goal.progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      goal.status === "COMPLETED"
                        ? "bg-emerald-500"
                        : "bg-[var(--text-primary)]"
                    }`}
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
