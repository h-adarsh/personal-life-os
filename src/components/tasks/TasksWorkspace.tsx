"use client";

import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarPlus,
  Check,
  FolderKanban,
  ListChecks,
  Loader2,
  Plus,
  Repeat,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  EXECUTION_UPDATED_EVENT,
  QuickTimeBlockModal,
} from "@/components/execution/QuickCreateModals";
import { ProjectModal } from "@/components/tasks/ProjectModal";
import { TaskDetailModal } from "@/components/tasks/TaskDetailModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { TaskPriority, TaskRecurrenceRule, TaskStatus } from "@/db/schema/tasks";
import { formatISTDateKeyLabel } from "@/lib/date";
import type { ProjectDTO, TaskDTO } from "@/lib/services/execution";
import type { GoalOptionDTO } from "@/lib/services/goals";

type TaskView = "today" | "upcoming" | "overdue" | "pending" | "completed";
type SortOption = "dueDate" | "priority" | "position" | "created";

interface TasksWorkspaceProps {
  initialProjects: ProjectDTO[];
  initialTasks: TaskDTO[];
  initialGoals: GoalOptionDTO[];
  todayKey: string;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const PRIORITY_BADGE_CLASSES: Record<TaskPriority, string> = {
  HIGH: "border-[var(--status-err)]/30 bg-[var(--status-err-bg)] text-[var(--status-err)]",
  MEDIUM:
    "border-[var(--status-warn)]/30 bg-[var(--status-warn-bg)] text-[var(--status-warn)]",
  LOW: "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]",
};

export function TasksWorkspace({
  initialProjects,
  initialTasks,
  initialGoals,
  todayKey,
}: TasksWorkspaceProps) {
  const [projects, setProjects] = useState<ProjectDTO[]>(initialProjects);
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks);
  const [goals, setGoals] = useState<GoalOptionDTO[]>(initialGoals);
  const [view, setView] = useState<TaskView>("today");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "ALL">(
    "ALL",
  );
  const [sortBy, setSortBy] = useState<SortOption>("dueDate");
  const [searchQuery, setSearchQuery] = useState("");

  // Quick inline add state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState<TaskPriority>("MEDIUM");
  const [quickAdding, setQuickAdding] = useState(false);

  // Modals & notifications
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [scheduleTask, setScheduleTask] = useState<TaskDTO | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<TaskDTO | null>(
    null,
  );
  const [deletingTask, setDeletingTask] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [projRes, taskRes, goalRes] = await Promise.all([
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/tasks", { cache: "no-store" }),
        fetch("/api/goals", { cache: "no-store" }),
      ]);
      if (projRes.ok) {
        const projData = (await projRes.json()) as { projects?: ProjectDTO[] };
        if (projData.projects) setProjects(projData.projects);
      }
      if (taskRes.ok) {
        const taskData = (await taskRes.json()) as { tasks?: TaskDTO[] };
        if (taskData.tasks) setTasks(taskData.tasks);
      }
      if (goalRes.ok) {
        const goalData = (await goalRes.json()) as { goals?: GoalOptionDTO[] };
        if (goalData.goals) setGoals(goalData.goals);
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

  useEffect(() => {
    if (!feedbackBanner) return;
    const timer = window.setTimeout(() => setFeedbackBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedbackBanner]);

  const projectMap = useMemo(() => {
    const map = new Map<string, ProjectDTO>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  const goalMap = useMemo(() => {
    const map = new Map<string, GoalOptionDTO>();
    for (const g of goals) {
      map.set(g.id, g);
    }
    return map;
  }, [goals]);

  const topLevelTasks = useMemo(
    () => tasks.filter((t) => t.parentTaskId === null),
    [tasks],
  );

  const subtasksByParent = useMemo(() => {
    const map = new Map<string, TaskDTO[]>();
    for (const task of tasks) {
      if (!task.parentTaskId) continue;
      const list = map.get(task.parentTaskId) ?? [];
      list.push(task);
      map.set(task.parentTaskId, list);
    }
    return map;
  }, [tasks]);

  const viewCounts = useMemo(() => {
    let today = 0;
    let upcoming = 0;
    let overdue = 0;
    let pending = 0;
    let completed = 0;

    for (const t of topLevelTasks) {
      if (t.status === "COMPLETED") {
        completed += 1;
        continue;
      }
      pending += 1;
      if (t.dueDate === todayKey) today += 1;
      else if (t.dueDate && t.dueDate < todayKey) overdue += 1;
      else if (t.dueDate && t.dueDate > todayKey) upcoming += 1;
    }

    return { today, upcoming, overdue, pending, completed };
  }, [todayKey, topLevelTasks]);

  const filteredTasks = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    const matched = topLevelTasks.filter((task) => {
      if (view === "completed") {
        if (task.status !== "COMPLETED") return false;
      } else {
        if (task.status === "COMPLETED") return false;
        if (view === "today" && task.dueDate !== todayKey) return false;
        if (view === "overdue" && (!task.dueDate || task.dueDate >= todayKey))
          return false;
        if (view === "upcoming" && (!task.dueDate || task.dueDate <= todayKey))
          return false;
      }

      if (projectFilter === "INBOX" && task.projectId !== null) return false;
      if (
        projectFilter !== "ALL" &&
        projectFilter !== "INBOX" &&
        task.projectId !== projectFilter
      ) {
        return false;
      }

      if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
        return false;
      }

      if (normalizedSearch) {
        const subs = subtasksByParent.get(task.id) ?? [];
        const matchesSelf =
          task.title.toLowerCase().includes(normalizedSearch) ||
          (task.description?.toLowerCase().includes(normalizedSearch) ?? false);
        const matchesSub = subs.some((s) =>
          s.title.toLowerCase().includes(normalizedSearch),
        );
        if (!matchesSelf && !matchesSub) return false;
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "position") {
        return a.position - b.position || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === "priority") {
        const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (diff !== 0) return diff;
        return (a.dueDate ?? "9999-12-31").localeCompare(
          b.dueDate ?? "9999-12-31",
        );
      }
      if (sortBy === "created") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      // dueDate default
      const aDue = a.dueDate ?? "9999-12-31";
      const bDue = b.dueDate ?? "9999-12-31";
      if (aDue !== bDue) return aDue.localeCompare(bDue);
      return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    });
  }, [
    priorityFilter,
    projectFilter,
    searchQuery,
    sortBy,
    subtasksByParent,
    todayKey,
    topLevelTasks,
    view,
  ]);

  async function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickTitle.trim()) return;
    setQuickAdding(true);

    const defaultDue =
      view === "today"
        ? todayKey
        : view === "overdue"
          ? todayKey
          : null;
    const defaultProject =
      projectFilter !== "ALL" && projectFilter !== "INBOX"
        ? projectFilter
        : null;

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickTitle.trim(),
          priority: quickPriority,
          dueDate: defaultDue,
          projectId: defaultProject,
          position: topLevelTasks.length,
        }),
      });

      const payload = (await response.json()) as { task?: TaskDTO };
      if (response.ok && payload.task) {
        setTasks((prev) => [payload.task!, ...prev]);
        setQuickTitle("");
        if (view === "completed") {
          setView("pending");
        }
      }
    } finally {
      setQuickAdding(false);
    }
  }

  async function updateTask(
    taskId: string,
    patch: Partial<{
      title: string;
      description: string | null;
      projectId: string | null;
      goalId: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | null;
      recurrenceRule: TaskRecurrenceRule | null;
    }>,
  ) {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });

    const payload = (await response.json()) as {
      task?: TaskDTO;
      spawnedTask?: TaskDTO | null;
      syncedBlockIds?: string[];
      error?: string;
    };

    if (!response.ok || !payload.task) {
      throw new Error(payload.error ?? "Failed to update task.");
    }

    setTasks((prev) => {
      const updated = prev.map((t) => (t.id === taskId ? payload.task! : t));
      return payload.spawnedTask ? [payload.spawnedTask, ...updated] : updated;
    });

    if (payload.spawnedTask && payload.spawnedTask.dueDate) {
      setFeedbackBanner(
        `Completed! Next recurring occurrence scheduled for ${formatISTDateKeyLabel(payload.spawnedTask.dueDate, true)}.`,
      );
    } else if (payload.syncedBlockIds && payload.syncedBlockIds.length > 0) {
      setFeedbackBanner(
        "Task completed and synced with linked time block on today's planner.",
      );
    }
  }

  async function handleDeleteTask(taskId: string) {
    const response = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    if (response.ok) {
      setTasks((prev) =>
        prev.filter((t) => t.id !== taskId && t.parentTaskId !== taskId),
      );
    }
  }

  async function handleCreateSubtask(parentTaskId: string, title: string) {
    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        parentTaskId,
        position: (subtasksByParent.get(parentTaskId) ?? []).length,
      }),
    });

    const payload = (await response.json()) as {
      task?: TaskDTO;
      error?: string;
    };

    if (!response.ok || !payload.task) {
      throw new Error(payload.error ?? "Failed to create subtask.");
    }

    setTasks((prev) => [...prev, payload.task!]);
  }

  async function handleMoveTask(taskId: string, direction: "up" | "down") {
    const index = filteredTasks.findIndex((t) => t.id === taskId);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapIndex < 0 || swapIndex >= filteredTasks.length) return;

    const reordered = [...filteredTasks];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(swapIndex, 0, moved);

    const updates = reordered.map((item, idx) => ({
      id: item.id,
      position: idx,
    }));
    const positionMap = new Map(updates.map((u) => [u.id, u.position]));

    setSortBy("position");
    setTasks((prev) =>
      prev.map((t) =>
        positionMap.has(t.id) ? { ...t, position: positionMap.get(t.id)! } : t,
      ),
    );

    await fetch("/api/tasks/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: updates }),
    });
  }

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [selectedTaskId, tasks],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">
            Execution / Tasks
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Tasks &amp; Projects
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProjectModalOpen(true)}
            className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 transition-colors"
          >
            <FolderKanban className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>Projects ({projects.filter((p) => !p.isArchived).length})</span>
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

      {/* Views Tab Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "today", label: "Today", count: viewCounts.today },
            { id: "overdue", label: "Overdue", count: viewCounts.overdue },
            { id: "upcoming", label: "Upcoming", count: viewCounts.upcoming },
            { id: "pending", label: "All Pending", count: viewCounts.pending },
            { id: "completed", label: "Completed", count: viewCounts.completed },
          ] as const
        ).map((tab) => {
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              aria-pressed={active}
              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-2 border transition-colors ${
                active
                  ? "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-mono px-1.5 py-0.2 rounded ${
                  tab.id === "overdue" && tab.count > 0
                    ? "bg-[var(--status-err-bg)] text-[var(--status-err)]"
                    : "bg-[var(--bg-app)] text-[var(--text-muted)]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline Quick-Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="flex flex-col sm:flex-row gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Plus className="w-4 h-4 text-[var(--text-muted)] ml-1 shrink-0" />
          <input
            type="text"
            name="quickTaskTitle"
            aria-label="Quick add task"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={
              view === "today"
                ? "Add a task for today and press Enter…"
                : "Add a new task and press Enter…"
            }
            className="flex-1 min-w-0 h-8 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Quick add priority"
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
            className="h-8 px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none"
          >
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <button
            type="submit"
            disabled={quickAdding || !quickTitle.trim()}
            className="h-8 px-3 rounded-md bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {quickAdding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            name="taskSearch"
            aria-label="Search tasks"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks…"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        >
          <option value="ALL">All Projects</option>
          <option value="INBOX">Inbox (No Project)</option>
          {projects
            .filter((p) => !p.isArchived)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as TaskPriority | "ALL")
          }
          className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        >
          <option value="ALL">All Priorities</option>
          <option value="HIGH">High Priority</option>
          <option value="MEDIUM">Medium Priority</option>
          <option value="LOW">Low Priority</option>
        </select>

        <select
          aria-label="Sort tasks"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        >
          <option value="dueDate">Sort: Due Date</option>
          <option value="priority">Sort: Priority</option>
          <option value="position">Sort: Manual Order</option>
          <option value="created">Sort: Recently Created</option>
        </select>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <div className="mx-auto w-9 h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] flex items-center justify-center text-[var(--text-muted)]">
            <ListChecks className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            No tasks in this view
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {view === "today"
              ? "Use the quick-add bar above to capture today's priorities or adjust your filters."
              : "Adjust your view or filter settings, or create a new task above."}
          </p>
        </section>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          {filteredTasks.map((task, idx) => {
            const completed = task.status === "COMPLETED";
            const project = task.projectId
              ? projectMap.get(task.projectId)
              : undefined;
            const linkedGoal = task.goalId ? goalMap.get(task.goalId) : undefined;
            const subs = subtasksByParent.get(task.id) ?? [];
            const completedSubs = subs.filter(
              (s) => s.status === "COMPLETED",
            ).length;
            const isOverdue =
              !completed && Boolean(task.dueDate && task.dueDate < todayKey);

            return (
              <li
                key={task.id}
                className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-hover)]/60 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    aria-label={
                      completed
                        ? `Mark "${task.title}" pending`
                        : `Complete "${task.title}"`
                    }
                    onClick={() =>
                      void updateTask(task.id, {
                        status: completed ? "PENDING" : "COMPLETED",
                      })
                    }
                    className={`mt-0.5 flex items-center justify-center w-4.5 h-4.5 rounded border shrink-0 transition-colors ${
                      completed
                        ? "bg-[var(--accent-solid)] border-[var(--accent-solid)] text-[var(--accent-solid-fg)]"
                        : "border-[var(--border-strong)] bg-[var(--bg-app)] hover:border-[var(--text-primary)]"
                    }`}
                  >
                    {completed && <Check className="w-3 h-3" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="min-w-0 flex-1 text-left space-y-1"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-sm font-medium ${
                          completed
                            ? "line-through text-[var(--text-muted)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.status === "IN_PROGRESS" && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--accent-indigo)]/15 text-[var(--accent-indigo)]">
                          In Progress
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[11px]">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-medium ${PRIORITY_BADGE_CLASSES[task.priority]}`}
                      >
                        {task.priority}
                      </span>

                      {project && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: project.color }}
                            aria-hidden="true"
                          />
                          <span>{project.name}</span>
                        </span>
                      )}

                      {linkedGoal && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--accent-indigo)]/30 bg-[var(--accent-indigo)]/10 text-[var(--accent-indigo)]">
                          <Target className="w-2.5 h-2.5" />
                          <span>{linkedGoal.title}</span>
                        </span>
                      )}

                      {task.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono ${
                            isOverdue
                              ? "text-[var(--status-err)] font-medium"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                          <span>
                            {task.dueDate === todayKey
                              ? "Today"
                              : formatISTDateKeyLabel(task.dueDate)}
                          </span>
                        </span>
                      )}

                      {task.recurrenceRule && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                          <Repeat className="w-3 h-3" />
                          <span>{task.recurrenceRule.toLowerCase()}</span>
                        </span>
                      )}

                      {subs.length > 0 && (
                        <span className="text-[var(--text-muted)] font-mono">
                          {completedSubs}/{subs.length} subtasks
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Row actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {!completed && (
                    <button
                      type="button"
                      onClick={() => setScheduleTask(task)}
                      aria-label={`Schedule "${task.title}" on planner`}
                      title="Schedule on Daily Planner"
                      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMoveTask(task.id, "up")}
                    aria-label={`Move "${task.title}" up`}
                    title="Move up"
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === filteredTasks.length - 1}
                    onClick={() => void handleMoveTask(task.id, "down")}
                    aria-label={`Move "${task.title}" down`}
                    title="Move down"
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 transition-colors"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTask(task)}
                    aria-label={`Delete "${task.title}"`}
                    title="Delete task"
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modals */}
      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        projects={projects}
        onProjectsChange={setProjects}
        onProjectDeleted={(deletedProjectId) => {
          setTasks((prev) =>
            prev.map((t) =>
              t.projectId === deletedProjectId ? { ...t, projectId: null } : t,
            ),
          );
          if (projectFilter === deletedProjectId) {
            setProjectFilter("ALL");
          }
        }}
      />

      <TaskDetailModal
        task={activeTask}
        subtasks={activeTask ? (subtasksByParent.get(activeTask.id) ?? []) : []}
        projects={projects}
        goals={goals}
        onClose={() => setSelectedTaskId(null)}
        onSaveTask={updateTask}
        onDeleteTask={handleDeleteTask}
        onCreateSubtask={handleCreateSubtask}
        onToggleSubtask={(sub) =>
          updateTask(sub.id, {
            status: sub.status === "COMPLETED" ? "PENDING" : "COMPLETED",
          })
        }
        onScheduleOnPlanner={(task) => {
          setSelectedTaskId(null);
          setScheduleTask(task);
        }}
      />

      <QuickTimeBlockModal
        open={Boolean(scheduleTask)}
        onClose={() => setScheduleTask(null)}
        defaultDate={
          scheduleTask?.dueDate && scheduleTask.dueDate >= todayKey
            ? scheduleTask.dueDate
            : todayKey
        }
        linkedTask={
          scheduleTask
            ? { id: scheduleTask.id, title: scheduleTask.title }
            : null
        }
        onSaved={(block) => {
          setFeedbackBanner(
            `Scheduled "${block.title}" on ${formatISTDateKeyLabel(block.blockDate)}.`,
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteTask)}
        onClose={() => setConfirmDeleteTask(null)}
        onConfirm={async () => {
          if (!confirmDeleteTask) return;
          setDeletingTask(true);
          try {
            await handleDeleteTask(confirmDeleteTask.id);
            setConfirmDeleteTask(null);
          } finally {
            setDeletingTask(false);
          }
        }}
        loading={deletingTask}
        title="Delete task?"
        description={
          confirmDeleteTask
            ? `Permanently delete "${confirmDeleteTask.title}" and any subtasks?`
            : ""
        }
        confirmLabel="Delete Task"
      />
    </div>
  );
}
