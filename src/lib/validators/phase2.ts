import { z } from "zod";
import {
  GOAL_AUTO_TRACK_MODES,
  GOAL_CATEGORIES,
  GOAL_HORIZONS,
  GOAL_STATUSES,
} from "@/db/schema/goals";
import { HABIT_CATEGORIES, HABIT_FREQUENCIES } from "@/db/schema/habits";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const createGoalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Goal title is required.")
    .max(200, "Goal title must be 200 characters or fewer."),
  description: z.string().trim().max(5000).nullable().optional(),
  category: z.enum(GOAL_CATEGORIES).default("PERSONAL"),
  horizon: z.enum(GOAL_HORIZONS).default("QUARTERLY"),
  targetValue: z.number().int().min(1).max(1_000_000).default(100),
  currentValue: z.number().int().min(0).max(1_000_000).default(0),
  unit: z.string().trim().min(1).max(24).default("%"),
  autoTrackMode: z.enum(GOAL_AUTO_TRACK_MODES).default("LINKED_ITEMS"),
  targetDate: istDateKeySchema.nullable().optional(),
  status: z.enum(GOAL_STATUSES).default("ACTIVE"),
  reflectionNotes: z.string().trim().max(10_000).nullable().optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        dueDate: istDateKeySchema.nullable().optional(),
      }),
    )
    .max(50)
    .optional(),
  linkedTaskIds: z.array(z.string().min(1)).max(100).optional(),
  linkedHabitIds: z.array(z.string().min(1)).max(100).optional(),
});

export const updateGoalSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Goal title is required.")
      .max(200, "Goal title must be 200 characters or fewer.")
      .optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    category: z.enum(GOAL_CATEGORIES).optional(),
    horizon: z.enum(GOAL_HORIZONS).optional(),
    targetValue: z.number().int().min(1).max(1_000_000).optional(),
    currentValue: z.number().int().min(0).max(1_000_000).optional(),
    unit: z.string().trim().min(1).max(24).optional(),
    autoTrackMode: z.enum(GOAL_AUTO_TRACK_MODES).optional(),
    targetDate: istDateKeySchema.nullable().optional(),
    status: z.enum(GOAL_STATUSES).optional(),
    reflectionNotes: z.string().trim().max(10_000).nullable().optional(),
    linkedTaskIds: z.array(z.string().min(1)).max(100).optional(),
    linkedHabitIds: z.array(z.string().min(1)).max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a goal.",
  });

export const createMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Milestone title is required.")
    .max(200, "Milestone title must be 200 characters or fewer."),
  dueDate: istDateKeySchema.nullable().optional(),
  position: z.number().int().min(0).optional(),
});

export const updateMilestoneSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Milestone title is required.")
      .max(200, "Milestone title must be 200 characters or fewer.")
      .optional(),
    isCompleted: z.boolean().optional(),
    dueDate: istDateKeySchema.nullable().optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a milestone.",
  });

export const createHabitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Habit title is required.")
    .max(160, "Habit title must be 160 characters or fewer."),
  description: z.string().trim().max(2000).nullable().optional(),
  goalId: z.string().trim().min(1).nullable().optional(),
  category: z.enum(HABIT_CATEGORIES).default("HEALTH"),
  frequency: z.enum(HABIT_FREQUENCIES).default("DAILY"),
  targetCount: z.number().int().min(1).max(1000).default(1),
  unit: z.string().trim().max(32).nullable().optional(),
  position: z.number().int().min(0).optional(),
});

export const updateHabitSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Habit title is required.")
      .max(160, "Habit title must be 160 characters or fewer.")
      .optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    goalId: z.string().trim().min(1).nullable().optional(),
    category: z.enum(HABIT_CATEGORIES).optional(),
    frequency: z.enum(HABIT_FREQUENCIES).optional(),
    targetCount: z.number().int().min(1).max(1000).optional(),
    unit: z.string().trim().max(32).nullable().optional(),
    isArchived: z.boolean().optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a habit.",
  });

export const toggleHabitLogSchema = z.object({
  logDate: istDateKeySchema,
  completedCount: z.number().int().min(0).max(1000).optional(),
  isCompleted: z.boolean().optional(),
  delta: z.number().int().min(-100).max(100).optional(),
});

export const yearMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be formatted as YYYY-MM.");
