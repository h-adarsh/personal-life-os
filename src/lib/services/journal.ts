import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { goals } from "@/db/schema/goals";
import {
  journalEntries,
  type JournalEntryRecord,
  type JournalEntryType,
} from "@/db/schema/journal";
import { projects } from "@/db/schema/tasks";
import { getISTDateKey, nowUTC } from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import { listGoalOptionsForUser, type GoalOptionDTO } from "@/lib/services/goals";

export interface JournalEntryDTO {
  id: string;
  entryDate: string;
  entryType: JournalEntryType;
  title: string;
  content: string;
  moodScore: number | null;
  energyScore: number | null;
  tags: string[];
  isPinned: boolean;
  goalId: string | null;
  goalTitle: string | null;
  projectId: string | null;
  projectName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JournalProjectOption {
  id: string;
  name: string;
  color: string;
}

export interface JournalWorkspaceData {
  todayKey: string;
  entries: JournalEntryDTO[];
  allTags: string[];
  goalOptions: GoalOptionDTO[];
  projectOptions: JournalProjectOption[];
}

function normalizeTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().replace(/^#/, "").toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    cleaned.push(tag);
  }
  return cleaned;
}

function serializeJournalEntry(
  row: JournalEntryRecord,
  goalTitle: string | null,
  projectName: string | null,
): JournalEntryDTO {
  return {
    id: row.id,
    entryDate: row.entryDate,
    entryType: row.entryType,
    title: row.title,
    content: row.content,
    moodScore: row.moodScore ?? null,
    energyScore: row.energyScore ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    isPinned: row.isPinned,
    goalId: row.goalId ?? null,
    goalTitle,
    projectId: row.projectId ?? null,
    projectName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getJournalWorkspaceData(
  userId: string,
): Promise<JournalWorkspaceData> {
  const todayKey = getISTDateKey();

  const [entryRows, goalOptions, projectRows] = await Promise.all([
    db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, userId))
      .orderBy(
        desc(journalEntries.isPinned),
        desc(journalEntries.entryDate),
        desc(journalEntries.updatedAt),
      ),
    listGoalOptionsForUser(userId),
    db
      .select({
        id: projects.id,
        name: projects.name,
        color: projects.color,
      })
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.isArchived, false)))
      .orderBy(asc(projects.name)),
  ]);

  const goalMap = new Map(goalOptions.map((g) => [g.id, g.title]));
  const projectMap = new Map(projectRows.map((p) => [p.id, p.name]));

  const tagSet = new Set<string>();
  const entries = entryRows.map((row) => {
    const tags = Array.isArray(row.tags) ? row.tags : [];
    for (const tag of tags) tagSet.add(tag);
    return serializeJournalEntry(
      row,
      row.goalId ? (goalMap.get(row.goalId) ?? null) : null,
      row.projectId ? (projectMap.get(row.projectId) ?? null) : null,
    );
  });

  return {
    todayKey,
    entries,
    allTags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
    goalOptions,
    projectOptions: projectRows,
  };
}

export async function createJournalEntryForUser(
  userId: string,
  input: {
    entryDate: string;
    entryType?: JournalEntryType;
    title: string;
    content: string;
    moodScore?: number | null;
    energyScore?: number | null;
    tags?: string[];
    isPinned?: boolean;
    goalId?: string | null;
    projectId?: string | null;
  },
): Promise<JournalEntryDTO> {
  let goalTitle: string | null = null;
  if (input.goalId) {
    const [g] = await db
      .select({ id: goals.id, title: goals.title })
      .from(goals)
      .where(and(eq(goals.id, input.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
    goalTitle = g.title;
  }

  let projectName: string | null = null;
  if (input.projectId) {
    const [p] = await db
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(and(eq(projects.id, input.projectId), eq(projects.userId, userId)));
    if (!p) throw new DomainError("Linked project not found.", 404);
    projectName = p.name;
  }

  const [created] = await db
    .insert(journalEntries)
    .values({
      userId,
      entryDate: input.entryDate,
      entryType: input.entryType ?? "DAILY_REFLECTION",
      title: input.title,
      content: input.content,
      moodScore: input.moodScore ?? null,
      energyScore: input.energyScore ?? null,
      tags: normalizeTags(input.tags),
      isPinned: input.isPinned ?? false,
      goalId: input.goalId ?? null,
      projectId: input.projectId ?? null,
    })
    .returning();

  if (!created) throw new DomainError("Failed to create journal entry.", 500);

  await eventBus.emit("JOURNAL_ENTRY_SAVED", {
    entryId: created.id,
    dateKey: created.entryDate,
    mood:
      created.moodScore !== null ? String(created.moodScore) : undefined,
    savedAtUtc: created.updatedAt.toISOString(),
  });

  return serializeJournalEntry(created, goalTitle, projectName);
}

export async function updateJournalEntryForUser(
  userId: string,
  entryId: string,
  patch: Partial<{
    entryDate: string;
    entryType: JournalEntryType;
    title: string;
    content: string;
    moodScore: number | null;
    energyScore: number | null;
    tags: string[];
    isPinned: boolean;
    goalId: string | null;
    projectId: string | null;
  }>,
): Promise<JournalEntryDTO> {
  if (patch.goalId) {
    const [g] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, patch.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
  }
  if (patch.projectId) {
    const [p] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, patch.projectId), eq(projects.userId, userId)));
    if (!p) throw new DomainError("Linked project not found.", 404);
  }

  const [updated] = await db
    .update(journalEntries)
    .set({
      ...(patch.entryDate !== undefined ? { entryDate: patch.entryDate } : {}),
      ...(patch.entryType !== undefined ? { entryType: patch.entryType } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.content !== undefined ? { content: patch.content } : {}),
      ...(patch.moodScore !== undefined ? { moodScore: patch.moodScore } : {}),
      ...(patch.energyScore !== undefined
        ? { energyScore: patch.energyScore }
        : {}),
      ...(patch.tags !== undefined ? { tags: normalizeTags(patch.tags) } : {}),
      ...(patch.isPinned !== undefined ? { isPinned: patch.isPinned } : {}),
      ...(patch.goalId !== undefined ? { goalId: patch.goalId } : {}),
      ...(patch.projectId !== undefined ? { projectId: patch.projectId } : {}),
      updatedAt: nowUTC(),
    })
    .where(
      and(eq(journalEntries.id, entryId), eq(journalEntries.userId, userId)),
    )
    .returning();

  if (!updated) throw new DomainError("Journal entry not found.", 404);

  const [goalRow, projectRow] = await Promise.all([
    updated.goalId
      ? db
          .select({ title: goals.title })
          .from(goals)
          .where(eq(goals.id, updated.goalId))
      : Promise.resolve([]),
    updated.projectId
      ? db
          .select({ name: projects.name })
          .from(projects)
          .where(eq(projects.id, updated.projectId))
      : Promise.resolve([]),
  ]);

  await eventBus.emit("JOURNAL_ENTRY_SAVED", {
    entryId: updated.id,
    dateKey: updated.entryDate,
    mood:
      updated.moodScore !== null ? String(updated.moodScore) : undefined,
    savedAtUtc: updated.updatedAt.toISOString(),
  });

  return serializeJournalEntry(
    updated,
    goalRow[0]?.title ?? null,
    projectRow[0]?.name ?? null,
  );
}

export async function deleteJournalEntryForUser(
  userId: string,
  entryId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(journalEntries)
    .where(
      and(eq(journalEntries.id, entryId), eq(journalEntries.userId, userId)),
    )
    .returning({ id: journalEntries.id });

  if (!deleted) throw new DomainError("Journal entry not found.", 404);
  return deleted.id;
}
