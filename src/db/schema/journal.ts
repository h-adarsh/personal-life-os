import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { goals } from "./goals";
import { projects } from "./tasks";

export const JOURNAL_ENTRY_TYPES = [
  "DAILY_REFLECTION",
  "WEEKLY_REVIEW",
  "NOTE",
  "GRATITUDE",
] as const;
export type JournalEntryType = (typeof JOURNAL_ENTRY_TYPES)[number];

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    entryDate: text("entry_date").notNull(),
    entryType: text("entry_type")
      .$type<JournalEntryType>()
      .notNull()
      .default("DAILY_REFLECTION"),
    title: text("title").notNull(),
    content: text("content").notNull(),
    moodScore: integer("mood_score"),
    energyScore: integer("energy_score"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    isPinned: boolean("is_pinned").notNull().default(false),
    goalId: text("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("journal_entries_user_date_idx").on(table.userId, table.entryDate),
    index("journal_entries_user_type_pinned_idx").on(
      table.userId,
      table.entryType,
      table.isPinned,
    ),
  ],
);

export type JournalEntryRecord = typeof journalEntries.$inferSelect;
