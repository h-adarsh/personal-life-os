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
import { habits } from "./habits";
import { timeBlocks } from "./planner";

export const ROUTINE_TYPES = [
  "MORNING",
  "NIGHT",
  "SKINCARE",
  "CUSTOM",
] as const;
export type RoutineType = (typeof ROUTINE_TYPES)[number];

export const routines = pgTable(
  "routines",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    habitId: text("habit_id").references(() => habits.id, {
      onDelete: "set null",
    }),
    timeBlockId: text("time_block_id").references(() => timeBlocks.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    routineType: text("routine_type")
      .$type<RoutineType>()
      .notNull()
      .default("MORNING"),
    targetTime: text("target_time"),
    isActive: boolean("is_active").notNull().default(true),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("routines_user_pos_idx").on(table.userId, table.position)],
);

export const routineSteps = pgTable(
  "routine_steps",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    routineId: text("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    durationMinutes: integer("duration_minutes"),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    index("routine_steps_routine_pos_idx").on(table.routineId, table.position),
  ],
);

export const routineStepLogs = pgTable(
  "routine_step_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    routineId: text("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    stepId: text("step_id")
      .notNull()
      .references(() => routineSteps.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(),
    isCompleted: boolean("is_completed").notNull().default(true),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("routine_step_logs_step_date_uidx").on(
      table.stepId,
      table.logDate,
    ),
    index("routine_step_logs_user_date_idx").on(
      table.userId,
      table.routineId,
      table.logDate,
    ),
  ],
);

export type RoutineRecord = typeof routines.$inferSelect;
export type RoutineStepRecord = typeof routineSteps.$inferSelect;
export type RoutineStepLogRecord = typeof routineStepLogs.$inferSelect;
