"use client";

import {
  BatteryCharging,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Loader2,
  Pin,
  Plus,
  Search,
  Smile,
  Sparkles,
  Tag,
  Target,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { EXECUTION_UPDATED_EVENT, notifyExecutionUpdated } from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  JOURNAL_ENTRY_TYPES,
  type JournalEntryType,
} from "@/db/schema/journal";
import { addDaysToISTDateKey, formatISTDateKeyLabel } from "@/lib/date";
import {
  JOURNAL_ENTRY_TYPE_LABELS,
  JOURNAL_PROMPT_TEMPLATES,
} from "@/lib/journal-labels";
import type {
  JournalEntryDTO,
  JournalWorkspaceData,
} from "@/lib/services/journal";

type JournalFilterTab =
  | "ALL"
  | "DAILY_REFLECTION"
  | "WEEKLY_REVIEW"
  | "NOTE"
  | "PINNED";

const ENTRY_TYPE_BADGE: Record<JournalEntryType, string> = {
  DAILY_REFLECTION:
    "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  WEEKLY_REVIEW:
    "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  NOTE: "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]",
  GRATITUDE:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

function renderMarkdownPreview(content: string) {
  const lines = content.split(/\r?\n/);
  return lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={index} className="h-2.5" />;
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h3
          key={index}
          className="pt-2 text-sm font-semibold text-[var(--text-primary)]"
        >
          {trimmed.slice(3)}
        </h3>
      );
    }
    if (trimmed.startsWith("# ")) {
      return (
        <h2
          key={index}
          className="pt-2 text-base font-semibold text-[var(--text-primary)]"
        >
          {trimmed.slice(2)}
        </h2>
      );
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      return (
        <div
          key={index}
          className="flex items-start gap-2 pl-2 text-sm text-[var(--text-primary)]"
        >
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--text-muted)] shrink-0" />
          <span>{trimmed.slice(2)}</span>
        </div>
      );
    }
    return (
      <p key={index} className="text-sm leading-relaxed text-[var(--text-primary)]">
        {line}
      </p>
    );
  });
}

interface JournalWorkspaceProps {
  initialData: JournalWorkspaceData;
  initialDateKey?: string;
}

export function JournalWorkspace({
  initialData,
  initialDateKey,
}: JournalWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<JournalWorkspaceData>(initialData);
  const [activeDateKey, setActiveDateKey] = useState(
    initialDateKey ?? initialData.todayKey,
  );
  const [dateScopeOnly, setDateScopeOnly] = useState(false);
  const [filterTab, setFilterTab] = useState<JournalFilterTab>("ALL");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Selected entry or creating new entry in right pane
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
    initialData.entries[0]?.id ?? null,
  );
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Composer / Editor fields
  const [entryDate, setEntryDate] = useState(
    initialData.entries[0]?.entryDate ?? initialDateKey ?? initialData.todayKey,
  );
  const [entryType, setEntryType] = useState<JournalEntryType>(
    initialData.entries[0]?.entryType ?? "DAILY_REFLECTION",
  );
  const [title, setTitle] = useState(initialData.entries[0]?.title ?? "");
  const [content, setContent] = useState(initialData.entries[0]?.content ?? "");
  const [moodScore, setMoodScore] = useState<number | null>(
    initialData.entries[0]?.moodScore ?? null,
  );
  const [energyScore, setEnergyScore] = useState<number | null>(
    initialData.entries[0]?.energyScore ?? null,
  );
  const [tagsInput, setTagsInput] = useState(
    initialData.entries[0]?.tags.join(", ") ?? "",
  );
  const [isPinned, setIsPinned] = useState(
    initialData.entries[0]?.isPinned ?? false,
  );
  const [goalId, setGoalId] = useState(initialData.entries[0]?.goalId ?? "");
  const [projectId, setProjectId] = useState(
    initialData.entries[0]?.projectId ?? "",
  );

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteEntry, setConfirmDeleteEntry] =
    useState<JournalEntryDTO | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const populateEditorFromEntry = useCallback((entry: JournalEntryDTO) => {
    setSelectedEntryId(entry.id);
    setEntryDate(entry.entryDate);
    setEntryType(entry.entryType);
    setTitle(entry.title);
    setContent(entry.content);
    setMoodScore(entry.moodScore);
    setEnergyScore(entry.energyScore);
    setTagsInput(entry.tags.join(", "));
    setIsPinned(entry.isPinned);
    setGoalId(entry.goalId ?? "");
    setProjectId(entry.projectId ?? "");
    setError(null);
  }, []);

  const startNewEntry = useCallback(
    (templateId?: string) => {
      const tpl = templateId
        ? JOURNAL_PROMPT_TEMPLATES.find((t) => t.id === templateId)
        : undefined;
      setSelectedEntryId(null);
      setIsPreviewMode(false);
      setEntryDate(activeDateKey);
      setEntryType(tpl?.entryType ?? "DAILY_REFLECTION");
      setTitle(tpl?.defaultTitle ?? "");
      setContent(tpl?.content ?? "");
      setMoodScore(null);
      setEnergyScore(null);
      setTagsInput(tpl?.defaultTags.join(", ") ?? "");
      setIsPinned(false);
      setGoalId("");
      setProjectId("");
      setError(null);
    },
    [activeDateKey],
  );

  const loadWorkspace = useCallback(async () => {
    const response = await fetch("/api/journal", { cache: "no-store" });
    if (!response.ok) return;
    const payload = (await response.json()) as JournalWorkspaceData;
    if (payload && Array.isArray(payload.entries)) {
      setData(payload);
    }
  }, []);

  useEffect(() => {
    const handleSync = () => {
      void loadWorkspace();
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(EXECUTION_UPDATED_EVENT, handleSync);
  }, [loadWorkspace]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.entries.filter((entry) => {
      if (dateScopeOnly && entry.entryDate !== activeDateKey) return false;
      if (filterTab === "PINNED" && !entry.isPinned) return false;
      if (
        filterTab !== "ALL" &&
        filterTab !== "PINNED" &&
        entry.entryType !== filterTab
      ) {
        return false;
      }
      if (selectedTag && !entry.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.content.toLowerCase().includes(q) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [
    data.entries,
    dateScopeOnly,
    activeDateKey,
    filterTab,
    selectedTag,
    searchQuery,
  ]);

  const selectedEntry = useMemo(
    () => data.entries.find((e) => e.id === selectedEntryId) ?? null,
    [data.entries, selectedEntryId],
  );

  function handleDateSwitch(nextDateKey: string) {
    setActiveDateKey(nextDateKey);
    if (!selectedEntryId) {
      setEntryDate(nextDateKey);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError("Title and entry content are required.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const endpoint = selectedEntryId
        ? `/api/journal/${selectedEntryId}`
        : "/api/journal";
      const response = await fetch(endpoint, {
        method: selectedEntryId ? "PATCH" : "POST",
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
        setError(payload.error ?? "Failed to save entry.");
        return;
      }

      setFeedback(
        selectedEntryId
          ? `Updated "${payload.entry.title}".`
          : `Saved "${payload.entry.title}" (${formatISTDateKeyLabel(payload.entry.entryDate)}).`,
      );
      populateEditorFromEntry(payload.entry);
      notifyExecutionUpdated();
      await loadWorkspace();
      router.refresh();
    } catch {
      setError("Network error while saving journal entry.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(entry: JournalEntryDTO) {
    const response = await fetch(`/api/journal/${entry.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !entry.isPinned }),
    });
    if (response.ok) {
      if (selectedEntryId === entry.id) {
        setIsPinned(!entry.isPinned);
      }
      notifyExecutionUpdated();
      await loadWorkspace();
      router.refresh();
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteEntry) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/journal/${confirmDeleteEntry.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        const deletedId = confirmDeleteEntry.id;
        setConfirmDeleteEntry(null);
        if (selectedEntryId === deletedId) {
          startNewEntry();
        }
        notifyExecutionUpdated();
        await loadWorkspace();
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & IST Date Switcher */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Reflection &amp; Insights / Phase 5
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <BookOpen className="h-5 w-5 text-[var(--text-muted)]" />
            Journal &amp; Notes
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Daily IST reflections, mood &amp; energy check-ins, and searchable markdown notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() =>
                handleDateSwitch(addDaysToISTDateKey(activeDateKey, -1))
              }
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleDateSwitch(data.todayKey)}
              className="px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:underline"
            >
              {activeDateKey === data.todayKey
                ? "Today"
                : formatISTDateKeyLabel(activeDateKey, true)}
            </button>
            <button
              type="button"
              onClick={() =>
                handleDateSwitch(addDaysToISTDateKey(activeDateKey, 1))
              }
              className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDateScopeOnly((prev) => !prev)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              dateScopeOnly
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {dateScopeOnly ? "Selected Day Only" : "All Dates"}
          </button>

          <button
            type="button"
            onClick={() => startNewEntry()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New Entry
          </button>
        </div>
      </header>

      {feedback ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Two-Column Notion-Style Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Archive, Filters & Search */}
        <aside className="space-y-4 lg:col-span-5">
          {/* Guided Check-In Templates */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Guided Check-In Prompts</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {JOURNAL_PROMPT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => startNewEntry(tpl.id)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search & Filter Tabs */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="search"
                aria-label="Search journal entries"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search titles, content, or #tags..."
                className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--border-strong)]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "DAILY_REFLECTION", label: "Daily Reflections" },
                  { id: "WEEKLY_REVIEW", label: "Weekly Reviews" },
                  { id: "NOTE", label: "Notes" },
                  { id: "PINNED", label: "Pinned" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    filterTab === tab.id
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {data.allTags.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1 border-t border-[var(--border-subtle)] pt-2.5">
                <Tag className="h-3 w-3 text-[var(--text-muted)] mr-0.5" />
                {data.allTags.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setSelectedTag((prev) => (prev === tag ? null : tag))
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                        active
                          ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Entries List */}
          <div className="space-y-2">
            {filteredEntries.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  No matching entries
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Write a reflection in the editor or pick a guided prompt above.
                </p>
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = entry.id === selectedEntryId;
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? "border-[var(--text-primary)] bg-[var(--bg-surface)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => populateEditorFromEntry(entry)}
                        className="min-w-0 flex-1 text-left space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {entry.title}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${ENTRY_TYPE_BADGE[entry.entryType]}`}
                          >
                            {JOURNAL_ENTRY_TYPE_LABELS[entry.entryType]}
                          </span>
                        </div>

                        <p className="line-clamp-2 text-[11px] text-[var(--text-muted)]">
                          {entry.content}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-[var(--text-muted)]">
                          <span>
                            {formatISTDateKeyLabel(entry.entryDate, true)}
                          </span>
                          {entry.moodScore !== null ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Smile className="h-2.5 w-2.5" />
                              Mood {entry.moodScore}/5
                            </span>
                          ) : null}
                          {entry.energyScore !== null ? (
                            <span className="inline-flex items-center gap-0.5">
                              <BatteryCharging className="h-2.5 w-2.5" />
                              Energy {entry.energyScore}/5
                            </span>
                          ) : null}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleTogglePin(entry)}
                        aria-label={`${entry.isPinned ? "Unpin" : "Pin"} ${entry.title}`}
                        className={`rounded p-1 transition-colors ${
                          entry.isPinned
                            ? "text-amber-500"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Pin
                          className="h-3.5 w-3.5"
                          fill={entry.isPinned ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Column: Editor & Reader Pane */}
        <section className="lg:col-span-7">
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {selectedEntry ? "Edit Entry" : "New Entry"}
                </span>
                {selectedEntry?.goalTitle ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                    <Target className="h-2.5 w-2.5" />
                    {selectedEntry.goalTitle}
                  </span>
                ) : null}
                {selectedEntry?.projectName ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                    <FolderKanban className="h-2.5 w-2.5" />
                    {selectedEntry.projectName}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPreviewMode((prev) => !prev)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  {isPreviewMode ? "Edit" : "Preview"}
                </button>
                {selectedEntry ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteEntry(selectedEntry)}
                    className="rounded-md border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] hover:border-rose-500/40 hover:text-rose-500"
                    aria-label={`Delete ${selectedEntry.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
              >
                {error}
              </div>
            ) : null}

            {isPreviewMode ? (
              <div className="space-y-4 py-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{formatISTDateKeyLabel(entryDate, true)}</span>
                    <span>·</span>
                    <span>{JOURNAL_ENTRY_TYPE_LABELS[entryType]}</span>
                    {moodScore !== null ? (
                      <>
                        <span>·</span>
                        <span>Mood {moodScore}/5</span>
                      </>
                    ) : null}
                    {energyScore !== null ? (
                      <>
                        <span>·</span>
                        <span>Energy {energyScore}/5</span>
                      </>
                    ) : null}
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                    {title || "Untitled Entry"}
                  </h2>
                </div>

                <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-4">
                  {renderMarkdownPreview(content)}
                </div>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="journal-editor-title"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Title
                    </label>
                    <input
                      id="journal-editor-title"
                      name="title"
                      type="text"
                      required
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Reflection or note title..."
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--border-strong)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="journal-editor-type"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Type
                    </label>
                    <select
                      id="journal-editor-type"
                      name="entryType"
                      value={entryType}
                      onChange={(event) =>
                        setEntryType(event.target.value as JournalEntryType)
                      }
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)]"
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
                      htmlFor="journal-editor-date"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Date (IST)
                    </label>
                    <input
                      id="journal-editor-date"
                      name="entryDate"
                      type="date"
                      required
                      value={entryDate}
                      onChange={(event) => setEntryDate(event.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[var(--text-primary)]">
                      Mood (1–5)
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setMoodScore((prev) =>
                              prev === score ? null : score,
                            )
                          }
                          aria-label={`Mood ${score}`}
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
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setEnergyScore((prev) =>
                              prev === score ? null : score,
                            )
                          }
                          aria-label={`Energy ${score}`}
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
                    htmlFor="journal-editor-content"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Content (Markdown supported)
                  </label>
                  <textarea
                    id="journal-editor-content"
                    name="content"
                    rows={11}
                    required
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    placeholder="Capture your daily wins, lessons, blockers, or long-form notes..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--border-strong)]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="journal-editor-tags"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Tags (comma-separated)
                    </label>
                    <input
                      id="journal-editor-tags"
                      name="tags"
                      type="text"
                      value={tagsInput}
                      onChange={(event) => setTagsInput(event.target.value)}
                      placeholder="morning, deep-work"
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="journal-editor-goal"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Link Goal
                    </label>
                    <select
                      id="journal-editor-goal"
                      name="goalId"
                      value={goalId}
                      onChange={(event) => setGoalId(event.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">None</option>
                      {data.goalOptions.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="journal-editor-project"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Link Project
                    </label>
                    <select
                      id="journal-editor-project"
                      name="projectId"
                      value={projectId}
                      onChange={(event) => setProjectId(event.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">None</option>
                      {data.projectOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label
                    htmlFor="journal-editor-pin"
                    className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)]"
                  >
                    <input
                      id="journal-editor-pin"
                      name="isPinned"
                      type="checkbox"
                      checked={isPinned}
                      onChange={(event) => setIsPinned(event.target.checked)}
                      className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
                    />
                    <Pin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Pin entry
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {selectedEntry ? "Save Changes" : "Save Entry"}
                  </button>
                </div>
              </>
            )}
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteEntry)}
        onClose={() => setConfirmDeleteEntry(null)}
        onConfirm={() => void handleConfirmDelete()}
        loading={deleting}
        title="Delete journal entry?"
        description={
          confirmDeleteEntry
            ? `This will permanently delete "${confirmDeleteEntry.title}".`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
