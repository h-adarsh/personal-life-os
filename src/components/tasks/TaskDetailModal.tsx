"use client";

import {
  CalendarPlus,
  Check,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  RECURRENCE_RULES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskRecurrenceRule,
  type TaskStatus,
} from "@/db/schema/tasks";
import type { ProjectDTO, TaskDTO } from "@/lib/services/execution";
import type { GoalOptionDTO } from "@/lib/services/goals";

interface TaskDetailModalProps {
  task: TaskDTO | null;
  subtasks: TaskDTO[];
  projects: ProjectDTO[];
  goals: GoalOptionDTO[];
  onClose: () => void;
  onSaveTask: (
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
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onCreateSubtask: (parentTaskId: string, title: string) => Promise<void>;
  onToggleSubtask: (subtask: TaskDTO) => Promise<void>;
  onScheduleOnPlanner: (task: TaskDTO) => void;
}

export function TaskDetailModal({
  task,
  subtasks,
  projects,
  goals,
  onClose,
  onSaveTask,
  onDeleteTask,
  onCreateSubtask,
  onToggleSubtask,
  onScheduleOnPlanner,
}: TaskDetailModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("PENDING");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [projectId, setProjectId] = useState("");
  const [goalId, setGoalId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [recurrenceRule, setRecurrenceRule] = useState<
    TaskRecurrenceRule | ""
  >("");
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingTargetId, setDeletingTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setStatus(task.status);
    setPriority(task.priority);
    setProjectId(task.projectId ?? "");
    setGoalId(task.goalId ?? "");
    setDueDate(task.dueDate ?? "");
    setRecurrenceRule(task.recurrenceRule ?? "");
    setSubtaskTitle("");
    setError(null);
  }, [task]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || !title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveTask(task.id, {
        title: title.trim(),
        description: description.trim() ? description.trim() : null,
        status,
        priority,
        projectId: projectId || null,
        goalId: goalId || null,
        dueDate: dueDate || null,
        recurrenceRule: recurrenceRule || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update task.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || !subtaskTitle.trim()) return;
    setAddingSubtask(true);
    try {
      await onCreateSubtask(task.id, subtaskTitle.trim());
      setSubtaskTitle("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add subtask.",
      );
    } finally {
      setAddingSubtask(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTargetId) return;
    setDeleting(true);
    try {
      const deletingParent = task && deletingTargetId === task.id;
      await onDeleteTask(deletingTargetId);
      setConfirmDeleteOpen(false);
      setDeletingTargetId(null);
      if (deletingParent) {
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ModalDialog
        open={Boolean(task)}
        onClose={onClose}
        title="Task Details"
        subtitle="Edit properties, subtasks, recurrence, or block time on your planner."
        maxWidthClass="w-[min(38rem,calc(100vw-2rem))]"
      >
        {task && (
          <div className="space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="detail-task-title"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Title
                </label>
                <input
                  id="detail-task-title"
                  name="title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="detail-task-desc"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Description
                </label>
                <textarea
                  id="detail-task-desc"
                  name="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add notes, checklist context, or acceptance criteria…"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-task-status"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Status
                  </label>
                  <select
                    id="detail-task-status"
                    name="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s === "IN_PROGRESS"
                          ? "In Progress"
                          : s === "COMPLETED"
                            ? "Completed"
                            : "Pending"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-task-priority"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Priority
                  </label>
                  <select
                    id="detail-task-priority"
                    name="priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TaskPriority)
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p === "HIGH"
                          ? "High"
                          : p === "MEDIUM"
                            ? "Medium"
                            : "Low"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label
                    htmlFor="detail-task-due"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Due Date (IST)
                  </label>
                  <input
                    id="detail-task-due"
                    name="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-task-project"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Project
                  </label>
                  <select
                    id="detail-task-project"
                    name="projectId"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  >
                    <option value="">Inbox (No Project)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.isArchived ? " (Archived)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-task-recurrence"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Recurrence
                  </label>
                  <select
                    id="detail-task-recurrence"
                    name="recurrenceRule"
                    value={recurrenceRule}
                    onChange={(e) =>
                      setRecurrenceRule(
                        e.target.value as TaskRecurrenceRule | "",
                      )
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  >
                    <option value="">Does not repeat</option>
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
                  htmlFor="detail-task-goal"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Linked Goal
                </label>
                <select
                  id="detail-task-goal"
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onScheduleOnPlanner(task)}
                    className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Schedule on Planner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingTargetId(task.id);
                      setConfirmDeleteOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--status-err)] hover:bg-[var(--status-err-bg)] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-8 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 transition-opacity"
                  >
                    {saving && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </div>
              </div>
            </form>

            {/* 1-Level Subtasks Section */}
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Subtasks (
                  {subtasks.filter((s) => s.status === "COMPLETED").length}/
                  {subtasks.length})
                </h2>
              </div>

              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <input
                  type="text"
                  name="subtaskTitle"
                  aria-label="Add subtask"
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Add a subtask and press Enter…"
                  className="flex-1 h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <button
                  type="submit"
                  disabled={addingSubtask || !subtaskTitle.trim()}
                  className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {addingSubtask ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Add</span>
                </button>
              </form>

              {subtasks.length > 0 && (
                <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
                  {subtasks.map((sub) => {
                    const done = sub.status === "COMPLETED";
                    return (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleSubtask(sub)}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                        >
                          <span
                            className={`flex items-center justify-center w-4 h-4 rounded border shrink-0 transition-colors ${
                              done
                                ? "bg-[var(--accent-solid)] border-[var(--accent-solid)] text-[var(--accent-solid-fg)]"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={`text-xs truncate ${
                              done
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {sub.title}
                          </span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Delete subtask ${sub.title}`}
                          onClick={() => {
                            setDeletingTargetId(sub.id);
                            setConfirmDeleteOpen(true);
                          }}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => {
          setConfirmDeleteOpen(false);
          setDeletingTargetId(null);
        }}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={
          deletingTargetId === task?.id ? "Delete task?" : "Delete subtask?"
        }
        description={
          deletingTargetId === task?.id
            ? "This task and all of its subtasks will be permanently deleted. Linked planner time blocks will remain as unlinked blocks."
            : "This subtask will be permanently deleted."
        }
        confirmLabel="Delete"
      />
    </>
  );
}
