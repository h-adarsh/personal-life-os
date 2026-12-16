"use client";

import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Flag,
  ListChecks,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  EXECUTION_UPDATED_EVENT,
  QuickTaskModal,
  QuickTimeBlockModal,
} from "@/components/execution/QuickCreateModals";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  addDaysToISTDateKey,
  addMonthsToMonthKey,
  formatDurationMinutes,
  formatISTDateKeyFull,
  formatISTDateKeyLabel,
  formatMinutesTo12h,
  getISTMonthGrid,
  getISTMonthKey,
  getISTWeekRange,
  getISTWeekdayShort,
} from "@/lib/date";
import type { UnifiedCalendarData } from "@/lib/services/calendar";

type CalendarViewMode = "month" | "week" | "day";

interface CalendarWorkspaceProps {
  initialData: UnifiedCalendarData;
  initialMonthKey: string;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function CalendarWorkspace({
  initialData,
  initialMonthKey,
}: CalendarWorkspaceProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<string>(initialData.todayKey);
  const [monthKey, setMonthKey] = useState<string>(initialMonthKey);
  const [data, setData] = useState<UnifiedCalendarData>(initialData);
  const [loading, setLoading] = useState(false);

  // Layer toggles
  const [showTimeBlocks, setShowTimeBlocks] = useState(true);
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [showHabitDots, setShowHabitDots] = useState(true);

  // Agenda drawer/modal state
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickBlockOpen, setQuickBlockOpen] = useState(false);

  const monthGrid = useMemo(() => getISTMonthGrid(monthKey), [monthKey]);
  const weekRange = useMemo(() => getISTWeekRange(cursorDate), [cursorDate]);

  const activeRange = useMemo(() => {
    if (viewMode === "month") {
      return { startKey: monthGrid.startKey, endKey: monthGrid.endKey };
    }
    if (viewMode === "week") {
      return { startKey: weekRange.startKey, endKey: weekRange.endKey };
    }
    return { startKey: cursorDate, endKey: cursorDate };
  }, [cursorDate, monthGrid.endKey, monthGrid.startKey, viewMode, weekRange.endKey, weekRange.startKey]);

  const fetchRange = useCallback(async (startKey: string, endKey: string) => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/calendar?start=${startKey}&end=${endKey}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as UnifiedCalendarData;
      setData(payload);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRange(activeRange.startKey, activeRange.endKey);
  }, [activeRange.endKey, activeRange.startKey, fetchRange]);

  useEffect(() => {
    const onUpdated = () => {
      void fetchRange(activeRange.startKey, activeRange.endKey);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
  }, [activeRange.endKey, activeRange.startKey, fetchRange]);

  function navigatePrev() {
    if (viewMode === "month") {
      setMonthKey((prev) => addMonthsToMonthKey(prev, -1));
    } else if (viewMode === "week") {
      const next = addDaysToISTDateKey(cursorDate, -7);
      setCursorDate(next);
      setMonthKey(getISTMonthKey(next));
    } else {
      const next = addDaysToISTDateKey(cursorDate, -1);
      setCursorDate(next);
      setMonthKey(getISTMonthKey(next));
    }
  }

  function navigateNext() {
    if (viewMode === "month") {
      setMonthKey((prev) => addMonthsToMonthKey(prev, 1));
    } else if (viewMode === "week") {
      const next = addDaysToISTDateKey(cursorDate, 7);
      setCursorDate(next);
      setMonthKey(getISTMonthKey(next));
    } else {
      const next = addDaysToISTDateKey(cursorDate, 1);
      setCursorDate(next);
      setMonthKey(getISTMonthKey(next));
    }
  }

  function navigateToday() {
    setCursorDate(data.todayKey);
    setMonthKey(getISTMonthKey(data.todayKey));
  }

  // Group data by dateKey
  const blocksByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarData["timeBlocks"]>();
    for (const blk of data.timeBlocks) {
      const list = map.get(blk.blockDate) ?? [];
      list.push(blk);
      map.set(blk.blockDate, list);
    }
    return map;
  }, [data.timeBlocks]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarData["tasks"]>();
    for (const t of data.tasks) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [data.tasks]);

  const milestonesByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarData["milestones"]>();
    for (const m of data.milestones) {
      const list = map.get(m.dueDate) ?? [];
      list.push(m);
      map.set(m.dueDate, list);
    }
    return map;
  }, [data.milestones]);

  const headingLabel =
    viewMode === "month"
      ? monthGrid.label
      : viewMode === "week"
        ? `${formatISTDateKeyLabel(weekRange.startKey)} – ${formatISTDateKeyLabel(weekRange.endKey, true)}`
        : formatISTDateKeyFull(cursorDate);

  const selectedDayBlocks = selectedDayKey
    ? (blocksByDate.get(selectedDayKey) ?? [])
    : [];
  const selectedDayTasks = selectedDayKey
    ? (tasksByDate.get(selectedDayKey) ?? [])
    : [];
  const selectedDayMilestones = selectedDayKey
    ? (milestonesByDate.get(selectedDayKey) ?? [])
    : [];
  const selectedDayHabit = selectedDayKey
    ? data.habitSummaries[selectedDayKey]
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">
            Execution / Calendar (Asia/Kolkata)
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {headingLabel}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            {(["month", "week", "day"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`h-7 px-2.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  viewMode === mode
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={navigatePrev}
              aria-label="Previous period"
              className="h-7 px-2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={navigateToday}
              className="h-7 px-2.5 rounded-md text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={navigateNext}
              aria-label="Next period"
              className="h-7 px-2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Layer Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTimeBlocks((v) => !v)}
            aria-pressed={showTimeBlocks}
            className={`h-7 px-2.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showTimeBlocks
                ? "border-[var(--accent-indigo)]/40 bg-[var(--accent-indigo)]/10 text-[var(--accent-indigo)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Time Blocks</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDeadlines((v) => !v)}
            aria-pressed={showDeadlines}
            className={`h-7 px-2.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showDeadlines
                ? "border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Tasks &amp; Milestones</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHabitDots((v) => !v)}
            aria-pressed={showHabitDots}
            className={`h-7 px-2.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showHabitDots
                ? "border-[var(--status-ok)]/40 bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Habit Dots</span>
          </button>
        </div>

        {loading && (
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Syncing…
          </span>
        )}
      </div>

      {/* MONTH VIEW */}
      {viewMode === "month" && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-subtle)]">
            {monthGrid.cells.map((cell) => {
              const dayBlocks = showTimeBlocks
                ? (blocksByDate.get(cell.dateKey) ?? [])
                : [];
              const dayTasks = showDeadlines
                ? (tasksByDate.get(cell.dateKey) ?? [])
                : [];
              const dayMilestones = showDeadlines
                ? (milestonesByDate.get(cell.dateKey) ?? [])
                : [];
              const habitSummary = showHabitDots
                ? data.habitSummaries[cell.dateKey]
                : undefined;
              const isToday = cell.dateKey === data.todayKey;

              const previewItems: Array<{
                id: string;
                label: string;
                tone: "block" | "task" | "overdue" | "milestone";
              }> = [
                ...dayBlocks.map((b) => ({
                  id: `blk-${b.id}`,
                  label: `${formatMinutesTo12h(b.startMinute)} ${b.title}`,
                  tone: "block" as const,
                })),
                ...dayTasks.map((t) => ({
                  id: `tsk-${t.id}`,
                  label: t.title,
                  tone:
                    t.status !== "COMPLETED" && cell.dateKey < data.todayKey
                      ? ("overdue" as const)
                      : ("task" as const),
                })),
                ...dayMilestones.map((m) => ({
                  id: `ms-${m.id}`,
                  label: `◆ ${m.title}`,
                  tone: "milestone" as const,
                })),
              ];

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDayKey(cell.dateKey)}
                  className={`min-h-24 sm:min-h-28 p-1.5 sm:p-2 text-left flex flex-col justify-between gap-1 hover:bg-[var(--bg-hover)]/60 transition-colors ${
                    !cell.inCurrentMonth ? "opacity-45 bg-[var(--bg-app)]/40" : ""
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono ${
                        isToday
                          ? "bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {habitSummary && habitSummary.completedCount > 0 && (
                      <span
                        title={`${habitSummary.completedCount}/${habitSummary.totalActiveHabits} habits`}
                        className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                          habitSummary.ratio >= 1
                            ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[var(--status-ok)]"
                          aria-hidden="true"
                        />
                        <span>{habitSummary.completedCount}</span>
                      </span>
                    )}
                  </div>

                  <div className="w-full space-y-0.5 overflow-hidden">
                    {previewItems.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className={`truncate text-[10px] px-1.5 py-0.5 rounded ${
                          item.tone === "overdue"
                            ? "bg-[var(--status-err-bg)] text-[var(--status-err)]"
                            : item.tone === "block"
                              ? "bg-[var(--accent-indigo)]/12 text-[var(--accent-indigo)]"
                              : item.tone === "milestone"
                                ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        }`}
                      >
                        {item.label}
                      </div>
                    ))}
                    {previewItems.length > 3 && (
                      <div className="text-[10px] text-[var(--text-muted)] px-1 font-mono">
                        +{previewItems.length - 3} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* WEEK VIEW */}
      {viewMode === "week" && (
        <section className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekRange.days.map((dateKey) => {
            const isToday = dateKey === data.todayKey;
            const dayBlocks = showTimeBlocks
              ? (blocksByDate.get(dateKey) ?? [])
              : [];
            const dayTasks = showDeadlines
              ? (tasksByDate.get(dateKey) ?? [])
              : [];
            const dayMilestones = showDeadlines
              ? (milestonesByDate.get(dateKey) ?? [])
              : [];
            const habitSummary = showHabitDots
              ? data.habitSummaries[dateKey]
              : undefined;

            return (
              <div
                key={dateKey}
                className={`rounded-xl border bg-[var(--bg-surface)] p-3 space-y-2.5 flex flex-col ${
                  isToday
                    ? "border-[var(--border-strong)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(dateKey)}
                  className="flex items-center justify-between text-left border-b border-[var(--border-subtle)] pb-2"
                >
                  <div>
                    <span className="block text-[11px] uppercase text-[var(--text-muted)]">
                      {getISTWeekdayShort(dateKey)}
                    </span>
                    <span className="text-sm font-semibold font-mono text-[var(--text-primary)]">
                      {formatISTDateKeyLabel(dateKey)}
                    </span>
                  </div>
                  {habitSummary && habitSummary.completedCount > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
                      {habitSummary.completedCount}/{habitSummary.totalActiveHabits}
                    </span>
                  )}
                </button>

                <div className="space-y-1.5 flex-1">
                  {dayBlocks.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-md px-2 py-1.5 bg-[var(--accent-indigo)]/10 text-[11px] text-[var(--text-primary)]"
                    >
                      <span className="block font-mono text-[10px] text-[var(--accent-indigo)]">
                        {formatMinutesTo12h(b.startMinute)}
                      </span>
                      <span className="block truncate font-medium">
                        {b.title}
                      </span>
                    </div>
                  ))}

                  {dayTasks.map((t) => {
                    const overdue =
                      t.status !== "COMPLETED" && dateKey < data.todayKey;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-md px-2 py-1 text-[11px] truncate ${
                          overdue
                            ? "bg-[var(--status-err-bg)] text-[var(--status-err)]"
                            : "bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                        }`}
                      >
                        {t.status === "COMPLETED" ? "✓ " : "• "}
                        {t.title}
                      </div>
                    );
                  })}

                  {dayMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-md px-2 py-1 bg-[var(--status-warn-bg)] text-[11px] text-[var(--status-warn)] truncate"
                    >
                      ◆ {m.title}
                    </div>
                  ))}

                  {dayBlocks.length === 0 &&
                    dayTasks.length === 0 &&
                    dayMilestones.length === 0 && (
                      <p className="text-[11px] text-[var(--text-muted)] py-3 text-center">
                        Open
                      </p>
                    )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDayKey(dateKey)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] text-left"
                >
                  Open day →
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* DAY VIEW */}
      {viewMode === "day" && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Agenda for {formatISTDateKeyFull(cursorDate)}
              </h2>
              {showHabitDots && data.habitSummaries[cursorDate] && (
                <p className="text-xs text-[var(--status-ok)]">
                  Habits completed:{" "}
                  {data.habitSummaries[cursorDate]!.completedCount}/
                  {data.habitSummaries[cursorDate]!.totalActiveHabits}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDayKey(cursorDate);
                  setQuickTaskOpen(true);
                }}
                className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDayKey(cursorDate);
                  setQuickBlockOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Time Block</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Time Blocks
              </h3>
              {(blocksByDate.get(cursorDate) ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 border border-dashed border-[var(--border-subtle)] rounded-lg text-center">
                  No time blocks scheduled.
                </p>
              ) : (
                <ul className="space-y-2">
                  {(blocksByDate.get(cursorDate) ?? []).map((b) => (
                    <li
                      key={b.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {b.title}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          {formatMinutesTo12h(b.startMinute)} –{" "}
                          {formatMinutesTo12h(b.endMinute)} (
                          {formatDurationMinutes(b.endMinute - b.startMinute)})
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {b.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Task Deadlines &amp; Milestones
              </h3>
              {(tasksByDate.get(cursorDate) ?? []).length === 0 &&
              (milestonesByDate.get(cursorDate) ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 border border-dashed border-[var(--border-subtle)] rounded-lg text-center">
                  No tasks or milestones due on this date.
                </p>
              ) : (
                <ul className="space-y-2">
                  {(tasksByDate.get(cursorDate) ?? []).map((t) => (
                    <li
                      key={t.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {t.title}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {t.status}
                      </span>
                    </li>
                  ))}
                  {(milestonesByDate.get(cursorDate) ?? []).map((m) => (
                    <li
                      key={m.id}
                      className="rounded-lg border border-[var(--status-warn)]/30 bg-[var(--status-warn-bg)] p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          ◆ {m.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          Goal: {m.goalTitle}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {m.isCompleted ? "DONE" : "OPEN"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Selected Date Agenda Drawer / Modal */}
      <ModalDialog
        open={Boolean(selectedDayKey) && !quickTaskOpen && !quickBlockOpen}
        onClose={() => setSelectedDayKey(null)}
        title={selectedDayKey ? formatISTDateKeyFull(selectedDayKey) : "Day Agenda"}
        subtitle="Time blocks, task deadlines, goal milestones, and habit consistency."
        maxWidthClass="w-[min(34rem,calc(100vw-2rem))]"
      >
        {selectedDayKey && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Flame className="w-3.5 h-3.5 text-[var(--status-ok)]" />
                <span>
                  Habits:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {selectedDayHabit?.completedCount ?? 0}/
                    {selectedDayHabit?.totalActiveHabits ?? 0}
                  </strong>{" "}
                  completed
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickTaskOpen(true)}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Quick Task</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickBlockOpen(true)}
                  className="h-8 px-2.5 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Quick Block</span>
                </button>
              </div>
            </div>

            {/* Time Blocks */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Time Blocks ({selectedDayBlocks.length})</span>
                </h2>
                <Link
                  href="/planner"
                  prefetch={false}
                  className="text-[11px] text-[var(--accent-indigo)] hover:underline"
                >
                  Open Planner →
                </Link>
              </div>
              {selectedDayBlocks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3 border border-dashed border-[var(--border-subtle)] rounded-lg text-center">
                  No time blocks scheduled for this date.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedDayBlocks.map((b) => (
                    <li
                      key={b.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text-primary)] truncate">
                          {b.title}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          {formatMinutesTo12h(b.startMinute)} –{" "}
                          {formatMinutesTo12h(b.endMinute)}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                        {b.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Tasks */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>Task Deadlines ({selectedDayTasks.length})</span>
                </h2>
                <Link
                  href="/tasks"
                  prefetch={false}
                  className="text-[11px] text-[var(--accent-indigo)] hover:underline"
                >
                  Open Tasks →
                </Link>
              </div>
              {selectedDayTasks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3 border border-dashed border-[var(--border-subtle)] rounded-lg text-center">
                  No task deadlines on this date.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedDayTasks.map((t) => {
                    const overdue =
                      t.status !== "COMPLETED" &&
                      selectedDayKey < data.todayKey;
                    return (
                      <li
                        key={t.id}
                        className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                          overdue
                            ? "border-[var(--status-err)]/30 bg-[var(--status-err-bg)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-app)]"
                        }`}
                      >
                        <span className="font-medium text-[var(--text-primary)] truncate">
                          {t.title}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Goal Milestones */}
            {selectedDayMilestones.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Goal Milestones ({selectedDayMilestones.length})</span>
                </h2>
                <ul className="space-y-1.5">
                  {selectedDayMilestones.map((m) => (
                    <li
                      key={m.id}
                      className="rounded-lg border border-[var(--status-warn)]/30 bg-[var(--status-warn-bg)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text-primary)] truncate">
                          ◆ {m.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          Goal: {m.goalTitle}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {m.isCompleted ? "DONE" : "OPEN"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </ModalDialog>

      <QuickTaskModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
        defaultDueDate={selectedDayKey ?? data.todayKey}
        onCreated={() => {
          void fetchRange(activeRange.startKey, activeRange.endKey);
        }}
      />

      <QuickTimeBlockModal
        open={quickBlockOpen}
        onClose={() => setQuickBlockOpen(false)}
        defaultDate={selectedDayKey ?? data.todayKey}
        onSaved={() => {
          void fetchRange(activeRange.startKey, activeRange.endKey);
        }}
      />
    </div>
  );
}
