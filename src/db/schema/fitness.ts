import {
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { goals } from "./goals";
import { timeBlocks } from "./planner";

export const WORKOUT_TYPES = [
  "STRENGTH",
  "CARDIO",
  "RUNNING",
  "WALKING",
  "YOGA",
  "MOBILITY",
  "SPORTS",
] as const;
export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export const WORKOUT_STATUSES = ["PLANNED", "COMPLETED"] as const;
export type WorkoutStatus = (typeof WORKOUT_STATUSES)[number];

export const dailyHealthMetrics = pgTable(
  "daily_health_metrics",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    metricDate: text("metric_date").notNull(), // YYYY-MM-DD in IST
    steps: integer("steps").default(0).notNull(),
    waterMl: integer("water_ml").default(0).notNull(),
    sleepHours: real("sleep_hours"),
    sleepQuality: integer("sleep_quality"), // 1-5
    weightKg: real("weight_kg"),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("daily_health_metrics_user_date_uidx").on(
      table.userId,
      table.metricDate,
    ),
  ],
);

export const workouts = pgTable(
  "workouts",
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
    timeBlockId: text("time_block_id").references(() => timeBlocks.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    workoutType: text("workout_type", { enum: WORKOUT_TYPES })
      .default("STRENGTH")
      .notNull(),
    workoutDate: text("workout_date").notNull(), // YYYY-MM-DD in IST
    durationMinutes: integer("duration_minutes").default(30).notNull(),
    distanceKm: real("distance_km"),
    caloriesBurned: integer("calories_burned"),
    status: text("status", { enum: WORKOUT_STATUSES })
      .default("PLANNED")
      .notNull(),
    notes: text("notes"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("workouts_user_date_idx").on(table.userId, table.workoutDate),
    index("workouts_user_goal_idx").on(table.userId, table.goalId),
  ],
);

export const exerciseLogs = pgTable(
  "exercise_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    workoutId: text("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    exerciseName: text("exercise_name").notNull(),
    sets: integer("sets"),
    reps: integer("reps"),
    weightKg: real("weight_kg"),
    durationSeconds: integer("duration_seconds"),
    position: integer("position").default(0).notNull(),
  },
  (table) => [
    index("exercise_logs_workout_pos_idx").on(
      table.workoutId,
      table.position,
    ),
  ],
);

export type DailyHealthMetricRecord = typeof dailyHealthMetrics.$inferSelect;
export type WorkoutRecord = typeof workouts.$inferSelect;
export type ExerciseLogRecord = typeof exerciseLogs.$inferSelect;
