import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { goals } from "./goals";

export const HABIT_CATEGORIES = [
  "HEALTH",
  "LEARNING",
  "PRODUCTIVITY",
  "MINDFULNESS",
  "PERSONAL_CARE",
] as const;
export type HabitCategory = (typeof HABIT_CATEGORIES)[number];

export const HABIT_FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY"] as const;
export type HabitFrequency = (typeof HABIT_FREQUENCIES)[number];

export const habits = pgTable(
  "habits",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    goalId: text("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category", { enum: HABIT_CATEGORIES })
      .default("HEALTH")
      .notNull(),
    frequency: text("frequency", { enum: HABIT_FREQUENCIES })
      .default("DAILY")
      .notNull(),
    targetCount: integer("target_count").default(1).notNull(),
    unit: text("unit"),
    isArchived: boolean("is_archived").default(false).notNull(),
    position: integer("position").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("habits_user_archived_pos_idx").on(
      table.userId,
      table.isArchived,
      table.position,
    ),
    index("habits_user_goal_idx").on(table.userId, table.goalId),
  ],
);

export const habitLogs = pgTable(
  "habit_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(), // YYYY-MM-DD in IST
    completedCount: integer("completed_count").default(1).notNull(),
    isCompleted: boolean("is_completed").default(true).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("habit_logs_habit_date_uidx").on(
      table.habitId,
      table.logDate,
    ),
    index("habit_logs_user_date_idx").on(table.userId, table.logDate),
  ],
);

export type HabitRecord = typeof habits.$inferSelect;
export type NewHabitRecord = typeof habits.$inferInsert;
export type HabitLogRecord = typeof habitLogs.$inferSelect;
export type NewHabitLogRecord = typeof habitLogs.$inferInsert;
