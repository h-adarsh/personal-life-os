"use client";

import { Archive, ArchiveRestore, Loader2, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { ProjectDTO } from "@/lib/services/execution";
import { PROJECT_COLOR_PRESETS } from "@/lib/validators/phase1";

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectDTO[];
  onProjectsChange: (projects: ProjectDTO[]) => void;
  onProjectDeleted: (projectId: string) => void;
}

export function ProjectModal({
  open,
  onClose,
  projects,
  onProjectsChange,
  onProjectDeleted,
}: ProjectModalProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(PROJECT_COLOR_PRESETS[0].value);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] =
    useState<ProjectDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setColor(PROJECT_COLOR_PRESETS[0].value);
      setEditingId(null);
      setError(null);
    }
  }, [open]);

  function startEdit(project: ProjectDTO) {
    setEditingId(project.id);
    setName(project.name);
    setColor(project.color);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setName("");
    setColor(PROJECT_COLOR_PRESETS[0].value);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const endpoint = editingId
        ? `/api/projects/${editingId}`
        : "/api/projects";
      const method = editingId ? "PATCH" : "POST";
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      });

      const payload = (await response.json()) as {
        project?: ProjectDTO;
        error?: string;
      };

      if (!response.ok || !payload.project) {
        setError(payload.error ?? "Failed to save project.");
        setSubmitting(false);
        return;
      }

      if (editingId) {
        onProjectsChange(
          projects.map((p) => (p.id === editingId ? payload.project! : p)),
        );
      } else {
        onProjectsChange([...projects, payload.project]);
      }

      cancelEdit();
      setSubmitting(false);
    } catch {
      setError("Network error while saving project.");
      setSubmitting(false);
    }
  }

  async function toggleArchive(project: ProjectDTO) {
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: !project.isArchived }),
      });
      const payload = (await response.json()) as { project?: ProjectDTO };
      if (response.ok && payload.project) {
        onProjectsChange(
          projects.map((p) => (p.id === project.id ? payload.project! : p)),
        );
      }
    } catch {
      setError("Unable to update project archive status.");
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteProject) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/projects/${confirmDeleteProject.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        onProjectsChange(
          projects.filter((p) => p.id !== confirmDeleteProject.id),
        );
        onProjectDeleted(confirmDeleteProject.id);
        if (editingId === confirmDeleteProject.id) {
          cancelEdit();
        }
        setConfirmDeleteProject(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ModalDialog
        open={open}
        onClose={onClose}
        title="Projects"
        subtitle="Organize tasks into calm, color-coded life areas."
        maxWidthClass="w-[min(34rem,calc(100vw-2rem))]"
      >
        <div className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
            >
              {error}
            </div>
          )}

          {/* Create / Edit Project Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {editingId ? "Edit Project" : "New Project"}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                name="projectName"
                aria-label="Project name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Deep Work, Personal Admin, Health…"
                className="flex-1 h-8 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-8 px-3 rounded-md bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 shrink-0"
              >
                {submitting && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                <span>{editingId ? "Save" : "Add Project"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-[var(--text-muted)]">Color:</span>
              {PROJECT_COLOR_PRESETS.map((preset) => {
                const selected = color.toLowerCase() === preset.value.toLowerCase();
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-label={`Select ${preset.label}`}
                    aria-pressed={selected}
                    onClick={() => setColor(preset.value)}
                    className={`w-5 h-5 rounded-full transition-transform ${
                      selected
                        ? "ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-app)] scale-105"
                        : "opacity-75 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: preset.value }}
                  />
                );
              })}
            </div>
          </form>

          {/* Existing Projects List */}
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Your Projects ({projects.length})
            </p>

            {projects.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-lg">
                No projects yet. Tasks without a project live in Inbox.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
                {projects.map((project) => (
                  <li
                    key={project.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: project.color }}
                        aria-hidden="true"
                      />
                      <span
                        className={`text-xs font-medium truncate ${
                          project.isArchived
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {project.name}
                      </span>
                      {project.isArchived && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                          Archived
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(project)}
                        aria-label={`Edit ${project.name}`}
                        title="Rename or recolor"
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchive(project)}
                        aria-label={
                          project.isArchived
                            ? `Unarchive ${project.name}`
                            : `Archive ${project.name}`
                        }
                        title={project.isArchived ? "Restore" : "Archive"}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        {project.isArchived ? (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProject(project)}
                        aria-label={`Delete ${project.name}`}
                        title="Delete project"
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--status-err)] hover:bg-[var(--status-err-bg)] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteProject)}
        onClose={() => setConfirmDeleteProject(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete project?"
        description={
          confirmDeleteProject
            ? `Delete "${confirmDeleteProject.name}"? Existing tasks in this project will not be deleted and will move to Inbox.`
            : ""
        }
        confirmLabel="Delete Project"
      />
    </>
  );
}
