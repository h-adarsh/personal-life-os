"use client";

import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  SkipForward,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EXECUTION_UPDATED_EVENT,
  QuickTimeBlockModal,
} from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { TimeBlockCategory, TimeBlockStatus } from "@/db/schema/planner";
import {
  addDaysToISTDateKey,
  formatDurationMinutes,
  formatISTDateKeyFull,
  formatISTDateKeyLabel,
  formatMinutesTo12h,
  getISTCurrentMinute,
} from "@/lib/date";
import type { TaskDTO, TimeBlockDTO } from "@/lib/services/execution";

interface PlannerWorkspaceProps {
  initialDate: string;
  todayKey: string;
  initialBlocks: TimeBlockDTO[];
  initialUnscheduledTasks: TaskDTO[];
}

interface PositionedBlock {
  block: TimeBlockDTO;
  columnIndex: number;
  totalColumns: number;
  hasOverlap: boolean;
}

const CATEGORY_STYLES: Record<
  TimeBlockCategory,
  { badge: string; card: string; label: string }
> = {
  WORK: {
    label: "Work",
    badge: "text-indigo-700 dark:text-indigo-300 bg-indigo-500/12 border-indigo-500/25",
    card: "border-indigo-500/35 bg-indigo-500/[0.07] dark:bg-indigo-400/[0.08]",
  },
  LEARNING: {
    label: "Learning",
    badge: "text-sky-700 dark:text-sky-300 bg-sky-500/12 border-sky-500/25",
    card: "border-sky-500/35 bg-sky-500/[0.07] dark:bg-sky-400/[0.08]",
  },
  EXERCISE: {
    label: "Exercise",
    badge: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/25",
    card: "border-emerald-500/35 bg-emerald-500/[0.07] dark:bg-emerald-400/[0.08]",
  },
  PERSONAL: {
    label: "Personal",
    badge: "text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-500/25",
    card: "border-amber-500/35 bg-amber-500/[0.07] dark:bg-amber-400/[0.08]",
  },
  ROUTINE: {
    label: "Routine",
    badge: "text-violet-700 dark:text-violet-300 bg-violet-500/12 border-violet-500/25",
    card: "border-violet-500/35 bg-violet-500/[0.07] dark:bg-violet-400/[0.08]",
  },
};

function layoutTimelineBlocks(blocks: TimeBlockDTO[]): PositionedBlock[] {
  if (blocks.length === 0) return [];
  const sorted = [...blocks].sort(
    (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute,
  );

  const clusters: TimeBlockDTO[][] = [];
  let currentCluster: TimeBlockDTO[] = [];
  let clusterMaxEnd = -1;

  for (const block of sorted) {
    if (currentCluster.length === 0 || block.startMinute < clusterMaxEnd) {
      currentCluster.push(block);
      clusterMaxEnd = Math.max(clusterMaxEnd, block.endMinute);
    } else {
      clusters.push(currentCluster);
      currentCluster = [block];
      clusterMaxEnd = block.endMinute;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedBlock[] = [];

  for (const cluster of clusters) {
    const columnEndMinutes: number[] = [];
    const assigned: Array<{ block: TimeBlockDTO; col: number }> = [];

    for (const block of cluster) {
      let assignedCol = columnEndMinutes.findIndex(
        (endMin) => endMin <= block.startMinute,
      );
      if (assignedCol === -1) {
        assignedCol = columnEndMinutes.length;
        columnEndMinutes.push(block.endMinute);
      } else {
        columnEndMinutes[assignedCol] = block.endMinute;
      }
      assigned.push({ block, col: assignedCol });
    }

    const totalColumns = Math.max(1, columnEndMinutes.length);
    for (const item of assigned) {
      positioned.push({
        block: item.block,
        columnIndex: item.col,
        totalColumns,
        hasOverlap: totalColumns > 1,
      });
    }
  }

  return positioned;
}

function findNextAvailableSlot(
  blocks: TimeBlockDTO[],
  isToday: boolean,
  currentMinute: number,
): { start: number; end: number } {
  const baseStart = isToday
    ? Math.min(22 * 60, Math.ceil(currentMinute / 30) * 30)
    : 9 * 60;

  let candidate = Math.max(0, baseStart);
  const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute);

  for (const blk of sorted) {
    if (blk.endMinute <= candidate) continue;
    if (candidate + 60 <= blk.startMinute) break;
    candidate = Math.min(23 * 60, blk.endMinute);
  }

  return {
    start: candidate,
    end: Math.min(1440, candidate + 60),
  };
}

export function PlannerWorkspace({
  initialDate,
  todayKey,
  initialBlocks,
  initialUnscheduledTasks,
}: PlannerWorkspaceProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [blocks, setBlocks] = useState<TimeBlockDTO[]>(initialBlocks);
  const [unscheduledTasks, setUnscheduledTasks] = useState<TaskDTO[]>(
    initialUnscheduledTasks,
  );
  const [loadingDate, setLoadingDate] = useState(false);
  const [nowMinuteIST, setNowMinuteIST] = useState<number>(() =>
    getISTCurrentMinute(),
  );

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimeBlockDTO | null>(null);
  const [linkedTask, setLinkedTask] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [slotStart, setSlotStart] = useState<number | undefined>(undefined);
  const [slotEnd, setSlotEnd] = useState<number | undefined>(undefined);
  const [confirmDeleteBlock, setConfirmDeleteBlock] =
    useState<TimeBlockDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const timelineScrollRef = useRef<HTMLDivElement>(null);

  const fetchDay = useCallback(async (dateKey: string) => {
    setLoadingDate(true);
    try {
      const response = await fetch(`/api/time-blocks?date=${dateKey}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        date: string;
        blocks: TimeBlockDTO[];
        unscheduledTasks: TaskDTO[];
      };
      setBlocks(payload.blocks);
      setUnscheduledTasks(payload.unscheduledTasks);
    } finally {
      setLoadingDate(false);
    }
  }, []);

  function changeDate(nextDate: string) {
    setSelectedDate(nextDate);
    void fetchDay(nextDate);
  }

  useEffect(() => {
    const onUpdated = () => {
      void fetchDay(selectedDate);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
  }, [fetchDay, selectedDate]);

  // Keep live IST indicator updated every 30s
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMinuteIST(getISTCurrentMinute());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  // Scroll timeline to current IST time (minus 2h) or 06:00 on initial mount
  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const targetTop =
      selectedDate === todayKey
        ? Math.max(0, getISTCurrentMinute() - 120)
        : 360;
    el.scrollTo({ top: targetTop, behavior: "auto" });
    // Only run on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!feedbackBanner) return;
    const timer = window.setTimeout(() => setFeedbackBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedbackBanner]);

  const positionedBlocks = useMemo(
    () => layoutTimelineBlocks(blocks),
    [blocks],
  );

  const overlapCount = useMemo(
    () => positionedBlocks.filter((p) => p.hasOverlap).length,
    [positionedBlocks],
  );

  const stats = useMemo(() => {
    let plannedMinutes = 0;
    let completedCount = 0;
    for (const blk of blocks) {
      plannedMinutes += blk.endMinute - blk.startMinute;
      if (blk.status === "COMPLETED") completedCount += 1;
    }
    return {
      totalBlocks: blocks.length,
      completedCount,
      plannedDuration: formatDurationMinutes(plannedMinutes),
    };
  }, [blocks]);

  function openNewBlockModal(opts?: {
    start?: number;
    end?: number;
    task?: { id: string; title: string };
  }) {
    setEditingBlock(null);
    setLinkedTask(opts?.task ?? null);
    setSlotStart(opts?.start);
    setSlotEnd(opts?.end);
    setModalOpen(true);
  }

  function openEditBlockModal(block: TimeBlockDTO) {
    setEditingBlock(block);
    setLinkedTask(null);
    setSlotStart(undefined);
    setSlotEnd(undefined);
    setModalOpen(true);
  }

  async function handleStatusChange(
    block: TimeBlockDTO,
    nextStatus: TimeBlockStatus,
  ) {
    const response = await fetch(`/api/time-blocks/${block.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!response.ok) return;

    const payload = (await response.json()) as {
      block: TimeBlockDTO;
      syncedTask?: TaskDTO | null;
      spawnedTask?: TaskDTO | null;
      spawnedDailyBlock?: TimeBlockDTO | null;
    };

    setBlocks((prev) =>
      prev.map((item) => (item.id === block.id ? payload.block : item)),
    );

    if (payload.syncedTask && payload.syncedTask.status === "COMPLETED") {
      setUnscheduledTasks((prev) =>
        prev.filter((t) => t.id !== payload.syncedTask!.id),
      );
      if (payload.spawnedTask?.dueDate) {
        setFeedbackBanner(
          `Completed! Synced task "${payload.syncedTask.title}" and scheduled next occurrence for ${formatISTDateKeyLabel(payload.spawnedTask.dueDate, true)}.`,
        );
      } else {
        setFeedbackBanner(
          `Completed! Linked task "${payload.syncedTask.title}" marked done.`,
        );
      }
    } else if (payload.spawnedDailyBlock) {
      setFeedbackBanner(
        `Completed! Next daily block scheduled for ${formatISTDateKeyLabel(payload.spawnedDailyBlock.blockDate)}.`,
      );
    }
  }

  async function handleDeleteConfirmed() {
    if (!confirmDeleteBlock) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/time-blocks/${confirmDeleteBlock.id}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        setConfirmDeleteBlock(null);
        await fetchDay(selectedDate);
      }
    } finally {
      setDeleting(false);
    }
  }

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const isViewingToday = selectedDate === todayKey;

  return (
    <div className="space-y-6">
      {/* Header & IST Date Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">
            Execution / Daily Planner
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {formatISTDateKeyFull(selectedDate)}
            </h1>
            {isViewingToday && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-[var(--status-ok)]/30 bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
                Today · IST
              </span>
            )}
            {overlapCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border border-[var(--status-warn)]/30 bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
                <AlertTriangle className="w-3 h-3" />
                <span>{overlapCount} overlapping blocks</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => changeDate(addDaysToISTDateKey(selectedDate, -1))}
              aria-label="Previous day"
              className="h-7 px-2 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Yesterday</span>
            </button>
            <button
              type="button"
              onClick={() => changeDate(todayKey)}
              className="h-7 px-2.5 rounded-md text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => changeDate(addDaysToISTDateKey(selectedDate, 1))}
              aria-label="Next day"
              className="h-7 px-2 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 transition-colors"
            >
              <span className="hidden sm:inline">Tomorrow</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="date"
            aria-label="Select planner date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) changeDate(e.target.value);
            }}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />

          <button
            type="button"
            onClick={() => openNewBlockModal()}
            className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Block</span>
          </button>
        </div>
      </header>

      {feedbackBanner && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-ok)]/30 bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-xs text-[var(--status-ok)] flex items-center justify-between gap-2"
        >
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-[11px] underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Day Summary Strip */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="w-3.5 h-3.5" />
          <span>
            <strong className="font-medium text-[var(--text-primary)]">
              {stats.totalBlocks}
            </strong>{" "}
            scheduled blocks
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>
            <strong className="font-medium text-[var(--text-primary)]">
              {stats.plannedDuration}
            </strong>{" "}
            planned
          </span>
        </span>
        <span>
          <strong className="font-medium text-[var(--text-primary)]">
            {stats.completedCount}/{stats.totalBlocks}
          </strong>{" "}
          completed
        </span>
        {loadingDate && (
          <span className="text-[11px] font-mono">Loading schedule…</span>
        )}
      </div>

      {/* Main 2-column layout: 24h Timeline + Unscheduled Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
        {/* 24-hour Visual Timeline */}
        <section
          aria-label="24-hour daily timeline"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-app)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>24-Hour IST Timeline (click any hour slot to schedule)</span>
            <span className="font-mono">00:00 – 24:00</span>
          </div>

          <div
            ref={timelineScrollRef}
            className="relative h-[680px] overflow-y-auto select-none"
          >
            <div className="relative h-[1440px] flex">
              {/* Left Hour Gutter */}
              <div className="w-16 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-app)]/50 relative">
                {hours.map((hour) => (
                  <div
                    key={hour}
                    style={{ top: `${hour * 60}px` }}
                    className="absolute inset-x-0 h-[60px] pr-2 text-right"
                  >
                    <span className="inline-block -translate-y-2 text-[10px] font-mono text-[var(--text-muted)]">
                      {formatMinutesTo12h(hour * 60)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Right Schedule Canvas */}
              <div className="relative flex-1 min-w-0">
                {/* Clickable Hour Slots */}
                {hours.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    aria-label={`Schedule block at ${formatMinutesTo12h(hour * 60)}`}
                    onClick={() =>
                      openNewBlockModal({
                        start: hour * 60,
                        end: Math.min(1440, hour * 60 + 60),
                      })
                    }
                    style={{ top: `${hour * 60}px` }}
                    className="absolute inset-x-0 h-[60px] border-t border-[var(--border-subtle)]/70 hover:bg-[var(--bg-hover)]/40 transition-colors text-left"
                  />
                ))}

                {/* Live Current Time Indicator Line */}
                {isViewingToday && (
                  <div
                    aria-hidden="true"
                    style={{ top: `${nowMinuteIST}px` }}
                    className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
                  >
                    <span className="w-2 h-2 -ml-1 rounded-full bg-[var(--accent-indigo)]" />
                    <div className="flex-1 h-[2px] bg-[var(--accent-indigo)]" />
                  </div>
                )}

                {/* Positioned Time Blocks */}
                {positionedBlocks.map(
                  ({ block, columnIndex, totalColumns, hasOverlap }) => {
                    const style = CATEGORY_STYLES[block.category];
                    const duration = block.endMinute - block.startMinute;
                    const compact = duration < 50;
                    const done = block.status === "COMPLETED";
                    const skipped = block.status === "SKIPPED";

                    return (
                      <article
                        key={block.id}
                        style={{
                          top: `${block.startMinute + 1}px`,
                          height: `${Math.max(34, duration - 2)}px`,
                          left: `calc(${(columnIndex / totalColumns) * 100}% + 4px)`,
                          width: `calc(${(1 / totalColumns) * 100}% - 8px)`,
                        }}
                        className={`absolute z-10 rounded-lg border px-2.5 py-1.5 overflow-hidden flex flex-col justify-between transition-opacity ${
                          style.card
                        } ${skipped ? "opacity-55" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-xs font-medium truncate ${
                                  done || skipped
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]"
                                }`}
                              >
                                {block.title}
                              </span>

                              {hasOverlap && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1 py-0.2 rounded bg-[var(--status-warn-bg)] text-[var(--status-warn)] border border-[var(--status-warn)]/30">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  <span>Overlap</span>
                                </span>
                              )}

                              {!compact && (
                                <span
                                  className={`text-[10px] px-1.5 py-0.2 rounded border font-medium ${style.badge}`}
                                >
                                  {style.label}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] font-mono mt-0.5 truncate">
                              <span>
                                {formatMinutesTo12h(block.startMinute)} –{" "}
                                {formatMinutesTo12h(block.endMinute)} (
                                {formatDurationMinutes(duration)})
                              </span>
                              {block.isRecurringDaily && (
                                <span className="inline-flex items-center gap-0.5 font-sans">
                                  <Repeat className="w-2.5 h-2.5" />
                                  Daily
                                </span>
                              )}
                            </div>

                            {!compact && block.taskId && block.taskTitle && (
                              <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] max-w-full truncate">
                                <Link2 className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">
                                  Task: {block.taskTitle}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Quick status & edit controls */}
                          <div className="flex items-center gap-0.5 shrink-0 bg-[var(--bg-surface)]/80 backdrop-blur-xs rounded-md border border-[var(--border-subtle)] p-0.5">
                            {block.status !== "COMPLETED" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(block, "COMPLETED")
                                }
                                aria-label={`Complete "${block.title}"`}
                                title="Complete"
                                className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-ok)] hover:bg-[var(--status-ok-bg)] transition-colors"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(block, "PENDING")
                                }
                                aria-label={`Reset "${block.title}" to pending`}
                                title="Reset to Pending"
                                className="p-1 rounded text-[var(--status-ok)] hover:bg-[var(--bg-hover)] transition-colors"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}

                            {block.status !== "SKIPPED" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(block, "SKIPPED")
                                }
                                aria-label={`Skip "${block.title}"`}
                                title="Skip"
                                className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                              >
                                <SkipForward className="w-3 h-3" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditBlockModal(block)}
                              aria-label={`Edit "${block.title}"`}
                              title="Edit / Reschedule"
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBlock(block)}
                              aria-label={`Delete "${block.title}"`}
                              title="Delete"
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  },
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Side Panel: Unscheduled Today / High-Priority Tasks */}
        <aside
          aria-label="Unscheduled priority tasks"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
        >
          <div className="space-y-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Unscheduled Tasks
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Due on/before {formatISTDateKeyLabel(selectedDate)} or High
              Priority.
            </p>
          </div>

          {unscheduledTasks.length === 0 ? (
            <div className="py-8 text-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 space-y-1">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                All clear
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                No unscheduled today or high-priority tasks remaining.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {unscheduledTasks.map((task) => (
                <li
                  key={task.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 space-y-2"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                      <span
                        className={
                          task.priority === "HIGH"
                            ? "text-[var(--status-err)] font-medium"
                            : ""
                        }
                      >
                        {task.priority}
                      </span>
                      {task.dueDate && (
                        <span className="font-mono">
                          Due{" "}
                          {task.dueDate === todayKey
                            ? "Today"
                            : formatISTDateKeyLabel(task.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextSlot = findNextAvailableSlot(
                        blocks,
                        isViewingToday,
                        nowMinuteIST,
                      );
                      openNewBlockModal({
                        start: nextSlot.start,
                        end: nextSlot.end,
                        task: { id: task.id, title: task.title },
                      });
                    }}
                    className="w-full h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Block Time</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {/* Create / Edit Time Block Modal */}
      <QuickTimeBlockModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingBlock(null);
          setLinkedTask(null);
        }}
        defaultDate={selectedDate}
        defaultStartMinute={slotStart}
        defaultEndMinute={slotEnd}
        linkedTask={linkedTask}
        editingBlock={editingBlock}
        onSaved={() => {
          void fetchDay(selectedDate);
        }}
      />

      {/* Delete Time Block Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmDeleteBlock)}
        onClose={() => setConfirmDeleteBlock(null)}
        onConfirm={handleDeleteConfirmed}
        loading={deleting}
        title="Delete time block?"
        description={
          confirmDeleteBlock
            ? `Remove "${confirmDeleteBlock.title}" from your ${formatISTDateKeyLabel(confirmDeleteBlock.blockDate)} timeline? Any linked task will remain in Tasks.`
            : ""
        }
        confirmLabel="Delete Block"
      />
    </div>
  );
}
