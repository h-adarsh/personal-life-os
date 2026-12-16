"use client";

import { Loader2, Pin, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { notifyExecutionUpdated } from "@/components/execution/QuickCreateModals";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  JOURNAL_ENTRY_TYPES,
  type JournalEntryType,
} from "@/db/schema/journal";
import { getISTDateKey } from "@/lib/date";
import {
  JOURNAL_ENTRY_TYPE_LABELS,
  JOURNAL_PROMPT_TEMPLATES,
} from "@/lib/journal-labels";
import type { GoalOptionDTO } from "@/lib/services/goals";
import type {
  JournalEntryDTO,
  JournalProjectOption,
  JournalWorkspaceData,
} from "@/lib/services/journal";

interface QuickJournalModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: JournalEntryType;
  defaultDate?: string;
  goalOptions?: GoalOptionDTO[];
  projectOptions?: JournalProjectOption[];
  onSaved?: (entry: JournalEntryDTO) => void;
}

export function QuickJournalModal({
  open,
  onClose,
  defaultType = "DAILY_REFLECTION",
  defaultDate,
  goalOptions: providedGoals,
  projectOptions: providedProjects,
  onSaved,
}: QuickJournalModalProps) {
  const router = useRouter();
  const [entryDate, setEntryDate] = useState(defaultDate ?? getISTDateKey());
  const [entryType, setEntryType] = useState<JournalEntryType>(defaultType);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [moodScore, setMoodScore] = useState<number | null>(null);
  const [energyScore, setEnergyScore] = useState<number | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [goalId, setGoalId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [goalsList, setGoalsList] = useState<GoalOptionDTO[]>(
    providedGoals ?? [],
  );
  const [projectsList, setProjectsList] = useState<JournalProjectOption[]>(
    providedProjects ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEntryDate(defaultDate ?? getISTDateKey());
    setEntryType(defaultType);
    setTitle(defaultType === "NOTE" ? "" : "Daily Check-In");
    setContent("");
    setMoodScore(null);
    setEnergyScore(null);
    setTagsInput("");
    setIsPinned(false);
    setGoalId("");
    setProjectId("");
    setError(null);

    if (providedGoals && providedProjects) {
      setGoalsList(providedGoals);
      setProjectsList(providedProjects);
    } else {
      void fetch("/api/journal", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return;
          const payload = (await res.json()) as JournalWorkspaceData;
          if (Array.isArray(payload.goalOptions)) {
            setGoalsList(payload.goalOptions);
          }
          if (Array.isArray(payload.projectOptions)) {
            setProjectsList(payload.projectOptions);
          }
        })
        .catch(() => undefined);
    }
  }, [open, defaultDate, defaultType, providedGoals, providedProjects]);

  function applyTemplate(templateId: string) {
    const tpl = JOURNAL_PROMPT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setEntryType(tpl.entryType);
    setTitle(tpl.defaultTitle);
    setContent(tpl.content);
    setTagsInput(tpl.defaultTags.join(", "));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate,
          entryType,
          title: title.trim(),
          content: content.trim(),
          moodScore,
          energyScore,
          tags,
          isPinned,
          goalId: goalId || null,
          projectId: projectId || null,
        }),
      });
      const payload = (await response.json()) as {
        entry?: JournalEntryDTO;
        error?: string;
      };
      if (!response.ok || !payload.entry) {
        setError(payload.error ?? "Failed to save journal entry.");
        return;
      }

      onSaved?.(payload.entry);
      notifyExecutionUpdated();
      router.refresh();
      onClose();
    } catch {
      setError("Network error while saving entry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={defaultType === "NOTE" ? "Quick Note" : "New Journal Entry"}
      subtitle="Capture daily reflections, mood & energy check-ins, or structured notes."
      maxWidthClass="w-[min(38rem,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
          >
            {error}
          </div>
        ) : null}

        {/* Guided Templates */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] mr-1">
            <Sparkles className="h-3 w-3" />
            Templates:
          </span>
          {JOURNAL_PROMPT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl.id)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="quick-journal-title"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Title
            </label>
            <input
              id="quick-journal-title"
              name="title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Title your reflection or note..."
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-journal-type"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Entry Type
            </label>
            <select
              id="quick-journal-type"
              name="entryType"
              value={entryType}
              onChange={(event) =>
                setEntryType(event.target.value as JournalEntryType)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {JOURNAL_ENTRY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {JOURNAL_ENTRY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-journal-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Date (IST)
            </label>
            <input
              id="quick-journal-date"
              name="entryDate"
              type="date"
              required
              value={entryDate}
              onChange={(event) => setEntryDate(event.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-primary)]">
              Mood (1–5)
            </span>
            <div className="flex items-center gap-1 pt-0.5">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() =>
                    setMoodScore((prev) => (prev === score ? null : score))
                  }
                  className={`h-8 w-8 rounded-md text-xs font-medium transition-colors ${
                    moodScore === score
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]"
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-primary)]">
              Energy (1–5)
            </span>
            <div className="flex items-center gap-1 pt-0.5">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() =>
                    setEnergyScore((prev) => (prev === score ? null : score))
                  }
                  className={`h-8 w-8 rounded-md text-xs font-medium transition-colors ${
                    energyScore === score
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]"
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="quick-journal-content"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes / Reflection
          </label>
          <textarea
            id="quick-journal-content"
            name="content"
            rows={6}
            required
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Write freely or use a guided prompt template above..."
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-journal-tags"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Tags (comma-separated)
            </label>
            <input
              id="quick-journal-tags"
              name="tags"
              type="text"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
              placeholder="focus, wins, health"
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-journal-goal"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Link Goal
            </label>
            <select
              id="quick-journal-goal"
              name="goalId"
              value={goalId}
              onChange={(event) => setGoalId(event.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">None</option>
              {goalsList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-journal-project"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Link Project
            </label>
            <select
              id="quick-journal-project"
              name="projectId"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              <option value="">None</option>
              {projectsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label
          htmlFor="quick-journal-pin"
          className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <input
            id="quick-journal-pin"
            name="isPinned"
            type="checkbox"
            checked={isPinned}
            onChange={(event) => setIsPinned(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          <Pin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          Pin this note to the top of Journal &amp; Notes
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Save Entry
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
