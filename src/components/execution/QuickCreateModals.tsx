"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  TIME_BLOCK_CATEGORIES,
  type TimeBlockCategory,
} from "@/db/schema/planner";
import {
  RECURRENCE_RULES,
  TASK_PRIORITIES,
  type TaskPriority,
  type TaskRecurrenceRule,
} from "@/db/schema/tasks";
import {
  formatMinutesTo24h,
  getISTCurrentMinute,
  getISTDateKey,
  parse24hToMinutes,
} from "@/lib/date";
import type { ProjectDTO, TaskDTO, TimeBlockDTO } from "@/lib/services/execution";
import type { GoalDTO } from "@/lib/services/goals";

export const EXECUTION_UPDATED_EVENT = "life-os:execution-updated";

export function notifyExecutionUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(EXECUTION_UPDATED_EVENT));
  }
}

interface QuickTaskModalProps {
  open: boolean;
  onClose: () => void;
  projects?: ProjectDTO[];
  defaultDueDate?: string | null;
  defaultProjectId?: string | null;
  onCreated?: (task: TaskDTO) => void;
}

export function QuickTaskModal({
  open,
  onClose,
  projects: providedProjects,
  defaultDueDate,
  defaultProjectId = null,
  onCreated,
}: QuickTaskModalProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectDTO[]>(
    providedProjects ?? [],
  );
  const [goals, setGoals] = useState<GoalDTO[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? "");
  const [goalId, setGoalId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>(
    defaultDueDate !== undefined ? (defaultDueDate ?? "") : getISTDateKey(),
  );
  const [recurrenceRule, setRecurrenceRule] = useState<
    TaskRecurrenceRule | ""
  >("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedProjects) {
      setProjects(providedProjects);
    }
  }, [providedProjects]);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setProjectId(defaultProjectId ?? "");
    setGoalId("");
    setDueDate(
      defaultDueDate !== undefined ? (defaultDueDate ?? "") : getISTDateKey(),
    );
    setRecurrenceRule("");
    setError(null);

    if (!providedProjects) {
      fetch("/api/projects?archived=false")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { projects?: ProjectDTO[] } | null) => {
          if (data?.projects) setProjects(data.projects);
        })
        .catch(() => {
          // Non-fatal if projects fail to prefetch
        });
    }

    fetch("/api/goals")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { goals?: GoalDTO[] } | null) => {
        if (data?.goals) setGoals(data.goals);
      })
      .catch(() => {
        // Non-fatal
      });
  }, [defaultDueDate, defaultProjectId, open, providedProjects]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          priority,
          projectId: projectId || null,
          goalId: goalId || null,
          dueDate: dueDate || null,
          recurrenceRule: recurrenceRule || null,
        }),
      });

      const payload = (await response.json()) as {
        task?: TaskDTO;
        error?: string;
      };

      if (!response.ok || !payload.task) {
        setError(payload.error ?? "Failed to create task.");
        setSubmitting(false);
        return;
      }

      onCreated?.(payload.task);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while creating task.");
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="New Task"
      subtitle="Dates are anchored to Asia/Kolkata (IST)."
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
            htmlFor="quick-task-title"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Title
          </label>
          <input
            id="quick-task-title"
            name="title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ship Phase 1 schema & execution engine…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="quick-task-desc"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes (optional)
          </label>
          <textarea
            id="quick-task-desc"
            name="description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Context, links, or definition of done…"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-task-priority"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Priority
            </label>
            <select
              id="quick-task-priority"
              name="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p === "HIGH" ? "High" : p === "MEDIUM" ? "Medium" : "Low"}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-task-due"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Due Date (IST)
            </label>
            <input
              id="quick-task-due"
              name="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-task-project"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Project
            </label>
            <select
              id="quick-task-project"
              name="projectId"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              <option value="">Inbox (No Project)</option>
              {projects
                .filter((p) => !p.isArchived)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-task-recurrence"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Repeat
            </label>
            <select
              id="quick-task-recurrence"
              name="recurrenceRule"
              value={recurrenceRule}
              onChange={(e) =>
                setRecurrenceRule(e.target.value as TaskRecurrenceRule | "")
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              <option value="">No Repeat</option>
              {RECURRENCE_RULES.map((rule) => (
                <option key={rule} value={rule}>
                  {rule === "DAILY"
                    ? "Daily"
                    : rule === "WEEKDAYS"
                      ? "Weekdays (Mon–Fri)"
                      : rule === "WEEKLY"
                        ? "Weekly"
                        : "Monthly"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="quick-task-goal"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Linked Goal (optional)
          </label>
          <select
            id="quick-task-goal"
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
            <span>Create Task</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface QuickTimeBlockModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultStartMinute?: number;
  defaultEndMinute?: number;
  linkedTask?: { id: string; title: string } | null;
  editingBlock?: TimeBlockDTO | null;
  onSaved?: (block: TimeBlockDTO) => void;
}

function getDefaultTimeRange(): { start: number; end: number } {
  const nowMin = getISTCurrentMinute();
  const rounded = Math.min(23 * 60, Math.ceil(nowMin / 30) * 30);
  const end = Math.min(1440, rounded + 60);
  return { start: rounded, end: Math.max(rounded + 30, end) };
}

export function QuickTimeBlockModal({
  open,
  onClose,
  defaultDate,
  defaultStartMinute,
  defaultEndMinute,
  linkedTask,
  editingBlock,
  onSaved,
}: QuickTimeBlockModalProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState<TimeBlockCategory>("WORK");
  const [blockDate, setBlockDate] = useState(getISTDateKey());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [isRecurringDaily, setIsRecurringDaily] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingBlock) {
      setTitle(editingBlock.title);
      setNotes(editingBlock.notes ?? "");
      setCategory(editingBlock.category);
      setBlockDate(editingBlock.blockDate);
      setStartTime(formatMinutesTo24h(editingBlock.startMinute));
      setEndTime(
        formatMinutesTo24h(
          editingBlock.endMinute === 1440 ? 1439 : editingBlock.endMinute,
        ),
      );
      setIsRecurringDaily(editingBlock.isRecurringDaily);
      return;
    }

    const fallback = getDefaultTimeRange();
    const startMin = defaultStartMinute ?? fallback.start;
    const endMin = defaultEndMinute ?? Math.min(1440, startMin + 60);

    setTitle(linkedTask?.title ?? "");
    setNotes("");
    setCategory("WORK");
    setBlockDate(defaultDate ?? getISTDateKey());
    setStartTime(formatMinutesTo24h(startMin));
    setEndTime(formatMinutesTo24h(endMin === 1440 ? 1439 : endMin));
    setIsRecurringDaily(false);
  }, [
    defaultDate,
    defaultEndMinute,
    defaultStartMinute,
    editingBlock,
    linkedTask,
    open,
  ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const startMinute = parse24hToMinutes(startTime);
    const parsedEnd = parse24hToMinutes(endTime);
    const endMinute = parsedEnd === 0 ? 1440 : parsedEnd;

    if (endMinute <= startMinute) {
      setError("End time must be after start time.");
      return;
    }

    setSubmitting(true);

    try {
      const endpoint = editingBlock
        ? `/api/time-blocks/${editingBlock.id}`
        : "/api/time-blocks";
      const method = editingBlock ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          notes: notes.trim() ? notes.trim() : null,
          category,
          blockDate,
          startMinute,
          endMinute,
          isRecurringDaily,
          ...(editingBlock
            ? {}
            : { taskId: linkedTask?.id ?? null }),
        }),
      });

      const payload = (await response.json()) as {
        block?: TimeBlockDTO;
        error?: string;
      };

      if (!response.ok || !payload.block) {
        setError(payload.error ?? "Failed to save time block.");
        setSubmitting(false);
        return;
      }

      onSaved?.(payload.block);
      notifyExecutionUpdated();
      router.refresh();
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving time block.");
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingBlock ? "Edit Time Block" : "New Time Block"}
      subtitle={
        linkedTask
          ? `Linked to task: ${linkedTask.title}`
          : editingBlock?.taskTitle
            ? `Linked to task: ${editingBlock.taskTitle}`
            : "Scheduled in Asia/Kolkata (IST)."
      }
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
            htmlFor="time-block-title"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Block Title
          </label>
          <input
            id="time-block-title"
            name="title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Deep work: Architecture & APIs…"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="time-block-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Date (IST)
            </label>
            <input
              id="time-block-date"
              name="blockDate"
              type="date"
              required
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="time-block-category"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Category
            </label>
            <select
              id="time-block-category"
              name="category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as TimeBlockCategory)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              {TIME_BLOCK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0) + cat.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="time-block-start"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Start Time
            </label>
            <input
              id="time-block-start"
              name="startTime"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="time-block-end"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              End Time
            </label>
            <input
              id="time-block-end"
              name="endTime"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="time-block-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes (optional)
          </label>
          <textarea
            id="time-block-notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Focus checklist or session notes…"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isRecurringDaily}
            onChange={(e) => setIsRecurringDaily(e.target.checked)}
            className="rounded border-[var(--border-strong)]"
          />
          <span>Repeat daily (auto-schedule tomorrow when completed)</span>
        </label>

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
            <span>{editingBlock ? "Save Changes" : "Schedule Block"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
