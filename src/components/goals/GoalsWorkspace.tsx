"use client";

import {
  Archive,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { QuickGoalModal } from "@/components/execution/Phase2QuickModals";
import { EXECUTION_UPDATED_EVENT } from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  GOAL_CATEGORIES,
  GOAL_HORIZONS,
  type GoalCategory,
  type GoalHorizon,
} from "@/db/schema/goals";
import { formatISTDateKeyLabel, getISTDaysUntil } from "@/lib/date";
import type { TaskDTO } from "@/lib/services/execution";
import type { GoalDTO, GoalMilestoneDTO } from "@/lib/services/goals";
import type { HabitDTO } from "@/lib/services/habits";

interface GoalsWorkspaceProps {
  initialGoals: GoalDTO[];
  initialTasks: TaskDTO[];
  initialHabits: HabitDTO[];
  todayKey: string;
}

export function GoalsWorkspace({
  initialGoals,
  initialTasks,
  initialHabits,
  todayKey,
}: GoalsWorkspaceProps) {
  const [goals, setGoals] = useState<GoalDTO[]>(initialGoals);
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks);
  const [habits, setHabits] = useState<HabitDTO[]>(initialHabits);

  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | "ALL">(
    "ALL",
  );
  const [categoryFilter, setCategoryFilter] = useState<GoalCategory | "ALL">(
    "ALL",
  );
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalDTO | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<GoalDTO | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const [milestoneDrafts, setMilestoneDrafts] = useState<
    Record<string, string>
  >({});
  const [expandedLinks, setExpandedLinks] = useState<Record<string, boolean>>(
    {},
  );
  const [expandedReflections, setExpandedReflections] = useState<
    Record<string, boolean>
  >({});
  const [reflectionDrafts, setReflectionDrafts] = useState<
    Record<string, string>
  >({});
  const [savingReflectionId, setSavingReflectionId] = useState<string | null>(
    null,
  );

  const refreshAll = useCallback(async () => {
    try {
      const [gRes, tRes, hRes] = await Promise.all([
        fetch("/api/goals", { cache: "no-store" }),
        fetch("/api/tasks", { cache: "no-store" }),
        fetch("/api/habits?archived=false", { cache: "no-store" }),
      ]);
      if (gRes.ok) {
        const gData = (await gRes.json()) as { goals?: GoalDTO[] };
        if (gData.goals) setGoals(gData.goals);
      }
      if (tRes.ok) {
        const tData = (await tRes.json()) as { tasks?: TaskDTO[] };
        if (tData.tasks) setTasks(tData.tasks);
      }
      if (hRes.ok) {
        const hData = (await hRes.json()) as { habits?: HabitDTO[] };
        if (hData.habits) setHabits(hData.habits);
      }
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => {
      void refreshAll();
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(EXECUTION_UPDATED_EVENT, onUpdated);
  }, [refreshAll]);

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      if (!showArchived && g.status === "ARCHIVED") return false;
      if (horizonFilter !== "ALL" && g.horizon !== horizonFilter) return false;
      if (categoryFilter !== "ALL" && g.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, goals, horizonFilter, showArchived]);

  async function handleToggleMilestone(
    goalId: string,
    milestone: GoalMilestoneDTO,
  ) {
    const response = await fetch(
      `/api/goals/${goalId}/milestones/${milestone.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !milestone.isCompleted }),
      },
    );
    if (!response.ok) return;
    const data = (await response.json()) as { goal?: GoalDTO };
    if (data.goal) {
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? data.goal! : g)),
      );
    }
  }

  async function handleAddMilestone(
    event: FormEvent<HTMLFormElement>,
    goalId: string,
  ) {
    event.preventDefault();
    const title = milestoneDrafts[goalId]?.trim();
    if (!title) return;

    const response = await fetch(`/api/goals/${goalId}/milestones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { goal?: GoalDTO };
    if (data.goal) {
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? data.goal! : g)),
      );
      setMilestoneDrafts((prev) => ({ ...prev, [goalId]: "" }));
    }
  }

  async function handleDeleteMilestone(goalId: string, milestoneId: string) {
    const response = await fetch(
      `/api/goals/${goalId}/milestones/${milestoneId}`,
      { method: "DELETE" },
    );
    if (!response.ok) return;
    const data = (await response.json()) as { goal?: GoalDTO };
    if (data.goal) {
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? data.goal! : g)),
      );
    }
  }

  async function handleSaveReflection(goal: GoalDTO) {
    setSavingReflectionId(goal.id);
    try {
      const notes =
        reflectionDrafts[goal.id] ?? goal.reflectionNotes ?? "";
      const response = await fetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reflectionNotes: notes.trim() ? notes.trim() : null,
        }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { goal?: GoalDTO };
      if (data.goal) {
        setGoals((prev) =>
          prev.map((g) => (g.id === goal.id ? data.goal! : g)),
        );
      }
    } finally {
      setSavingReflectionId(null);
    }
  }

  async function handleArchiveToggle(goal: GoalDTO) {
    const nextStatus = goal.status === "ARCHIVED" ? "ACTIVE" : "ARCHIVED";
    const response = await fetch(`/api/goals/${goal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { goal?: GoalDTO };
    if (data.goal) {
      setGoals((prev) =>
        prev.map((g) => (g.id === goal.id ? data.goal! : g)),
      );
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteGoal) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/goals/${confirmDeleteGoal.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setGoals((prev) =>
          prev.filter((g) => g.id !== confirmDeleteGoal.id),
        );
        setConfirmDeleteGoal(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  function renderCountdown(targetDate: string | null) {
    if (!targetDate) return null;
    const diff = getISTDaysUntil(targetDate, todayKey);
    const label =
      diff === 0
        ? "Due today"
        : diff > 0
          ? `${diff}d left`
          : `${Math.abs(diff)}d overdue`;
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-mono ${
          diff < 0 ? "text-[var(--status-err)]" : "text-[var(--text-muted)]"
        }`}
      >
        <Calendar className="w-3 h-3" />
        <span>
          {formatISTDateKeyLabel(targetDate, true)} ({label})
        </span>
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">
            Execution / Goals
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Goals &amp; Milestones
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
              setEditingGoal(null);
              setModalOpen(true);
            }}
            className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
        </div>
      </header>

      {/* Horizon Tabs + Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", ...GOAL_HORIZONS] as const).map((horizon) => {
            const active = horizonFilter === horizon;
            return (
              <button
                key={horizon}
                type="button"
                onClick={() => setHorizonFilter(horizon)}
                aria-pressed={active}
                className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                }`}
              >
                {horizon === "ALL"
                  ? "All Horizons"
                  : horizon.charAt(0) + horizon.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter goals by category"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as GoalCategory | "ALL")
          }
          className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        >
          <option value="ALL">All Categories</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.charAt(0) + c.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Goal Cards */}
      {filteredGoals.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <div className="mx-auto w-9 h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] flex items-center justify-center text-[var(--text-muted)]">
            <Target className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">
              No goals in this view
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Create a weekly, monthly, quarterly, or yearly goal and link
              milestones, tasks, and habits for automatic progress tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setModalOpen(true);
            }}
            className="h-8 px-3 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Goal</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredGoals.map((goal) => {
            const linksOpen = Boolean(expandedLinks[goal.id]);
            const reflectionOpen = Boolean(expandedReflections[goal.id]);
            const reflectionValue =
              reflectionDrafts[goal.id] ?? goal.reflectionNotes ?? "";
            const totalLinked =
              goal.linkedTasks.length + goal.linkedHabits.length;

            return (
              <article
                key={goal.id}
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 flex flex-col justify-between ${
                  goal.status === "ARCHIVED" ? "opacity-65" : ""
                }`}
              >
                <div className="space-y-4">
                  {/* Top Meta & Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]">
                          {goal.horizon}
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]">
                          {goal.category}
                        </span>
                        {goal.status === "COMPLETED" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Completed</span>
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
                        {goal.title}
                      </h2>

                      {goal.description && (
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {goal.description}
                        </p>
                      )}

                      {renderCountdown(goal.targetDate)}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit goal "${goal.title}"`}
                        onClick={() => {
                          setEditingGoal(goal);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          goal.status === "ARCHIVED"
                            ? `Restore goal "${goal.title}"`
                            : `Archive goal "${goal.title}"`
                        }
                        onClick={() => void handleArchiveToggle(goal)}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete goal "${goal.title}"`}
                        onClick={() => setConfirmDeleteGoal(goal)}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)]">
                        {goal.autoTrackMode === "LINKED_ITEMS"
                          ? "Auto-tracked progress"
                          : "Manual progress"}
                      </span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">
                        {goal.unit === "%"
                          ? `${goal.progressPercent}%`
                          : `${goal.currentValue}/${goal.targetValue} ${goal.unit} (${goal.progressPercent}%)`}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          goal.status === "COMPLETED"
                            ? "bg-[var(--status-ok)]"
                            : "bg-[var(--accent-indigo)]"
                        }`}
                        style={{ width: `${goal.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Milestones */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      <span>
                        Milestones (
                        {goal.milestones.filter((m) => m.isCompleted).length}/
                        {goal.milestones.length})
                      </span>
                    </div>

                    {goal.milestones.length > 0 && (
                      <ul className="space-y-1">
                        {goal.milestones.map((m) => (
                          <li
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleMilestone(goal.id, m)
                              }
                              className="flex items-center gap-2 min-w-0 flex-1 text-left"
                            >
                              <span
                                className={`flex items-center justify-center w-4 h-4 rounded border shrink-0 transition-colors ${
                                  m.isCompleted
                                    ? "bg-[var(--accent-solid)] border-[var(--accent-solid)] text-[var(--accent-solid-fg)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                                }`}
                              >
                                {m.isCompleted && <Check className="w-3 h-3" />}
                              </span>
                              <span
                                className={`text-xs truncate ${
                                  m.isCompleted
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]"
                                }`}
                              >
                                {m.title}
                              </span>
                            </button>

                            <button
                              type="button"
                              aria-label={`Delete milestone "${m.title}"`}
                              onClick={() =>
                                void handleDeleteMilestone(goal.id, m.id)
                              }
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-err)]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <form
                      onSubmit={(e) => void handleAddMilestone(e, goal.id)}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        name={`milestone-${goal.id}`}
                        aria-label={`Add milestone to ${goal.title}`}
                        value={milestoneDrafts[goal.id] ?? ""}
                        onChange={(e) =>
                          setMilestoneDrafts((prev) => ({
                            ...prev,
                            [goal.id]: e.target.value,
                          }))
                        }
                        placeholder="Add milestone…"
                        className="flex-1 h-7 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                      />
                      <button
                        type="submit"
                        disabled={!milestoneDrafts[goal.id]?.trim()}
                        className="h-7 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45 inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    </form>
                  </div>
                </div>

                {/* Linked Tasks/Habits & Reflections Accordions */}
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLinks((prev) => ({
                          ...prev,
                          [goal.id]: !prev[goal.id],
                        }))
                      }
                      className="h-7 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>
                        Linked ({goal.linkedTasks.length} tasks ·{" "}
                        {goal.linkedHabits.length} habits)
                      </span>
                      {linksOpen ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReflections((prev) => ({
                          ...prev,
                          [goal.id]: !prev[goal.id],
                        }))
                      }
                      className="h-7 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <NotebookPen className="w-3.5 h-3.5" />
                      <span>Reflections</span>
                      {reflectionOpen ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  {linksOpen && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 space-y-2 text-xs">
                      {totalLinked === 0 ? (
                        <p className="text-[var(--text-muted)]">
                          No tasks or habits linked yet. Edit this goal or link
                          items from Tasks / Habits.
                        </p>
                      ) : (
                        <>
                          {goal.linkedTasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2"
                            >
                              <span
                                className={
                                  t.status === "COMPLETED"
                                    ? "line-through text-[var(--text-muted)] truncate"
                                    : "text-[var(--text-primary)] truncate"
                                }
                              >
                                Task: {t.title}
                              </span>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                {t.status}
                              </span>
                            </div>
                          ))}
                          {goal.linkedHabits.map((h) => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] truncate">
                                <Flame className="w-3 h-3 text-[var(--status-warn)] shrink-0" />
                                <span className="truncate">{h.title}</span>
                              </span>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                {h.completions30d} logs (30d)
                              </span>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {reflectionOpen && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 space-y-2">
                      <textarea
                        rows={3}
                        aria-label={`Reflection notes for ${goal.title}`}
                        value={reflectionValue}
                        onChange={(e) =>
                          setReflectionDrafts((prev) => ({
                            ...prev,
                            [goal.id]: e.target.value,
                          }))
                        }
                        placeholder="Capture achievements, blockers, and adjustments…"
                        className="w-full px-2.5 py-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingReflectionId === goal.id}
                          onClick={() => void handleSaveReflection(goal)}
                          className="h-7 px-3 rounded-md bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-[11px] font-medium hover:opacity-90 disabled:opacity-60"
                        >
                          {savingReflectionId === goal.id
                            ? "Saving…"
                            : "Save Notes"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <QuickGoalModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingGoal(null);
        }}
        editingGoal={editingGoal}
        availableTasks={tasks}
        availableHabits={habits}
        onSaved={(saved) => {
          setGoals((prev) => {
            const exists = prev.some((g) => g.id === saved.id);
            return exists
              ? prev.map((g) => (g.id === saved.id ? saved : g))
              : [saved, ...prev];
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteGoal)}
        onClose={() => setConfirmDeleteGoal(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete goal?"
        description={
          confirmDeleteGoal
            ? `Permanently delete "${confirmDeleteGoal.title}" and its milestones? Linked tasks and habits will remain intact.`
            : ""
        }
        confirmLabel="Delete Goal"
      />
    </div>
  );
}
