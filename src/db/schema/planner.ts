import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tasks } from "./tasks";

export const TIME_BLOCK_CATEGORIES = [
  "WORK",
  "LEARNING",
  "EXERCISE",
  "PERSONAL",
  "ROUTINE",
] as const;
export type TimeBlockCategory = (typeof TIME_BLOCK_CATEGORIES)[number];

export const TIME_BLOCK_STATUSES = [
  "PENDING",
  "COMPLETED",
  "SKIPPED",
] as const;
export type TimeBlockStatus = (typeof TIME_BLOCK_STATUSES)[number];

export const timeBlocks = pgTable(
  "time_blocks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    taskId: text("task_id").references(() => tasks.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    notes: text("notes"),
    category: text("category", { enum: TIME_BLOCK_CATEGORIES })
      .default("WORK")
      .notNull(),
    blockDate: text("block_date").notNull(), // YYYY-MM-DD in IST
    startMinute: integer("start_minute").notNull(), // 0-1439
    endMinute: integer("end_minute").notNull(), // 1-1440
    status: text("status", { enum: TIME_BLOCK_STATUSES })
      .default("PENDING")
      .notNull(),
    isRecurringDaily: boolean("is_recurring_daily").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("time_blocks_user_date_idx").on(table.userId, table.blockDate),
    index("time_blocks_user_task_date_idx").on(
      table.userId,
      table.taskId,
      table.blockDate,
    ),
  ],
);

export type TimeBlockRecord = typeof timeBlocks.$inferSelect;
export type NewTimeBlockRecord = typeof timeBlocks.$inferInsert;
