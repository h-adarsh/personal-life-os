import { z } from "zod";
import {
  BILLING_CYCLES,
  BUDGET_CATEGORIES,
  FINANCE_CATEGORIES,
  TRANSACTION_SOURCES,
  TRANSACTION_TYPES,
} from "@/db/schema/finance";
import { WORKOUT_STATUSES, WORKOUT_TYPES } from "@/db/schema/fitness";
import { istDateKeySchema } from "@/lib/validators/phase1";
import { yearMonthSchema } from "@/lib/validators/phase2";

export const createTransactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amountPaise: z
    .number()
    .int("Amount must be an integer in paise.")
    .min(1, "Amount must be greater than ₹0.")
    .max(1_000_000_000, "Amount exceeds supported maximum."),
  category: z.enum(FINANCE_CATEGORIES),
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(160, "Title must be 160 characters or fewer."),
  notes: z.string().trim().max(2000).nullable().optional(),
  transactionDate: istDateKeySchema,
  sourceModule: z.enum(TRANSACTION_SOURCES).default("MANUAL"),
  sourceId: z.string().trim().min(1).nullable().optional(),
});

export const updateTransactionSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES).optional(),
    amountPaise: z
      .number()
      .int("Amount must be an integer in paise.")
      .min(1, "Amount must be greater than ₹0.")
      .max(1_000_000_000)
      .optional(),
    category: z.enum(FINANCE_CATEGORIES).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    transactionDate: istDateKeySchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a transaction.",
  });

export const upsertBudgetSchema = z.object({
  monthKey: yearMonthSchema,
  category: z.enum(BUDGET_CATEGORIES),
  limitPaise: z
    .number()
    .int("Budget limit must be an integer in paise.")
    .min(1, "Budget limit must be greater than ₹0.")
    .max(1_000_000_000),
});

export const createSubscriptionSchema = z.object({
  name: z.string().trim().min(1, "Subscription name is required.").max(120),
  amountPaise: z.number().int().min(1).max(1_000_000_000),
  category: z.enum(FINANCE_CATEGORIES).default("SUBSCRIPTIONS"),
  billingCycle: z.enum(BILLING_CYCLES).default("MONTHLY"),
  nextBillingDate: istDateKeySchema,
  isActive: z.boolean().default(true),
  autoLogExpense: z.boolean().default(true),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const updateSubscriptionSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    amountPaise: z.number().int().min(1).max(1_000_000_000).optional(),
    category: z.enum(FINANCE_CATEGORIES).optional(),
    billingCycle: z.enum(BILLING_CYCLES).optional(),
    nextBillingDate: istDateKeySchema.optional(),
    isActive: z.boolean().optional(),
    autoLogExpense: z.boolean().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a subscription.",
  });

export const createSavingsGoalSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(160),
  goalId: z.string().trim().min(1).nullable().optional(),
  targetPaise: z.number().int().min(100, "Target must be at least ₹1.").max(1_000_000_000),
  savedPaise: z.number().int().min(0).max(1_000_000_000).default(0),
  targetDate: istDateKeySchema.nullable().optional(),
});

export const updateSavingsGoalSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    goalId: z.string().trim().min(1).nullable().optional(),
    targetPaise: z.number().int().min(100).max(1_000_000_000).optional(),
    savedPaise: z.number().int().min(0).max(1_000_000_000).optional(),
    contributePaise: z.number().int().min(-1_000_000_000).max(1_000_000_000).optional(),
    targetDate: istDateKeySchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a savings goal.",
  });

export const upsertHealthMetricsSchema = z.object({
  metricDate: istDateKeySchema,
  steps: z.number().int().min(0).max(200_000).optional(),
  stepsDelta: z.number().int().min(-50_000).max(50_000).optional(),
  waterMl: z.number().int().min(0).max(20_000).optional(),
  waterDeltaMl: z.number().int().min(-5_000).max(5_000).optional(),
  sleepHours: z.number().min(0).max(24).nullable().optional(),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  weightKg: z.number().min(20).max(400).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const exerciseLogInputSchema = z.object({
  exerciseName: z.string().trim().min(1, "Exercise name is required.").max(120),
  sets: z.number().int().min(1).max(100).nullable().optional(),
  reps: z.number().int().min(1).max(1000).nullable().optional(),
  weightKg: z.number().min(0).max(1000).nullable().optional(),
  durationSeconds: z.number().int().min(1).max(86400).nullable().optional(),
});

export const createWorkoutSchema = z.object({
  title: z.string().trim().min(1, "Workout title is required.").max(160),
  workoutType: z.enum(WORKOUT_TYPES).default("STRENGTH"),
  workoutDate: istDateKeySchema,
  durationMinutes: z.number().int().min(1).max(1440).default(30),
  distanceKm: z.number().min(0).max(500).nullable().optional(),
  caloriesBurned: z.number().int().min(0).max(20_000).nullable().optional(),
  status: z.enum(WORKOUT_STATUSES).default("PLANNED"),
  goalId: z.string().trim().min(1).nullable().optional(),
  timeBlockId: z.string().trim().min(1).nullable().optional(),
  notes: z.string().trim().max(3000).nullable().optional(),
  exercises: z.array(exerciseLogInputSchema).max(50).optional(),
});

export const updateWorkoutSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    workoutType: z.enum(WORKOUT_TYPES).optional(),
    workoutDate: istDateKeySchema.optional(),
    durationMinutes: z.number().int().min(1).max(1440).optional(),
    distanceKm: z.number().min(0).max(500).nullable().optional(),
    caloriesBurned: z.number().int().min(0).max(20_000).nullable().optional(),
    status: z.enum(WORKOUT_STATUSES).optional(),
    goalId: z.string().trim().min(1).nullable().optional(),
    timeBlockId: z.string().trim().min(1).nullable().optional(),
    notes: z.string().trim().max(3000).nullable().optional(),
    exercises: z.array(exerciseLogInputSchema).max(50).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a workout.",
  });
