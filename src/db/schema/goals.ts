import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const GOAL_CATEGORIES = [
  "CAREER",
  "LEARNING",
  "FINANCE",
  "HEALTH",
  "PERSONAL",
  "SOCIAL",
  "TRAVEL",
] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export const GOAL_HORIZONS = [
  "WEEKLY",
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
] as const;
export type GoalHorizon = (typeof GOAL_HORIZONS)[number];

export const GOAL_AUTO_TRACK_MODES = ["MANUAL", "LINKED_ITEMS"] as const;
export type GoalAutoTrackMode = (typeof GOAL_AUTO_TRACK_MODES)[number];

export const GOAL_STATUSES = ["ACTIVE", "COMPLETED", "ARCHIVED"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const goals = pgTable(
  "goals",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category", { enum: GOAL_CATEGORIES })
      .default("PERSONAL")
      .notNull(),
    horizon: text("horizon", { enum: GOAL_HORIZONS })
      .default("QUARTERLY")
      .notNull(),
    targetValue: integer("target_value").default(100).notNull(),
    currentValue: integer("current_value").default(0).notNull(),
    unit: text("unit").default("%").notNull(),
    autoTrackMode: text("auto_track_mode", { enum: GOAL_AUTO_TRACK_MODES })
      .default("LINKED_ITEMS")
      .notNull(),
    targetDate: text("target_date"), // YYYY-MM-DD in IST
    status: text("status", { enum: GOAL_STATUSES })
      .default("ACTIVE")
      .notNull(),
    reflectionNotes: text("reflection_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("goals_user_status_horizon_idx").on(
      table.userId,
      table.status,
      table.horizon,
    ),
  ],
);

export const goalMilestones = pgTable(
  "goal_milestones",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    goalId: text("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    isCompleted: boolean("is_completed").default(false).notNull(),
    dueDate: text("due_date"), // YYYY-MM-DD in IST
    position: integer("position").default(0).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("goal_milestones_goal_pos_idx").on(table.goalId, table.position),
    index("goal_milestones_user_due_idx").on(table.userId, table.dueDate),
  ],
);

export type GoalRecord = typeof goals.$inferSelect;
export type NewGoalRecord = typeof goals.$inferInsert;
export type GoalMilestoneRecord = typeof goalMilestones.$inferSelect;
export type NewGoalMilestoneRecord = typeof goalMilestones.$inferInsert;
