import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { goals } from "./goals";

export const TASK_PRIORITIES = ["HIGH", "MEDIUM", "LOW"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const RECURRENCE_RULES = [
  "DAILY",
  "WEEKDAYS",
  "WEEKLY",
  "MONTHLY",
] as const;
export type TaskRecurrenceRule = (typeof RECURRENCE_RULES)[number];

export const projects = pgTable(
  "projects",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").default("#6366F1").notNull(),
    icon: text("icon"),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("projects_user_archived_idx").on(table.userId, table.isArchived)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    goalId: text("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    parentTaskId: text("parent_task_id").references(
      (): AnyPgColumn => tasks.id,
      { onDelete: "cascade" },
    ),
    title: text("title").notNull(),
    description: text("description"),
    priority: text("priority", { enum: TASK_PRIORITIES })
      .default("MEDIUM")
      .notNull(),
    status: text("status", { enum: TASK_STATUSES })
      .default("PENDING")
      .notNull(),
    dueDate: text("due_date"), // YYYY-MM-DD in IST
    reminderAt: timestamp("reminder_at", { withTimezone: true }),
    recurrenceRule: text("recurrence_rule", { enum: RECURRENCE_RULES }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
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
    index("tasks_user_status_due_idx").on(
      table.userId,
      table.status,
      table.dueDate,
    ),
    index("tasks_user_parent_idx").on(table.userId, table.parentTaskId),
    index("tasks_user_project_idx").on(table.userId, table.projectId),
    index("tasks_user_goal_idx").on(table.userId, table.goalId),
  ],
);

export type ProjectRecord = typeof projects.$inferSelect;
export type NewProjectRecord = typeof projects.$inferInsert;
export type TaskRecord = typeof tasks.$inferSelect;
export type NewTaskRecord = typeof tasks.$inferInsert;
