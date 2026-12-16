import { z } from "zod";
import {
  GROCERY_CATEGORIES,
  MEAL_RECIPE_TYPES,
  MEAL_SLOTS,
} from "@/db/schema/meals";
import { ROUTINE_TYPES } from "@/db/schema/routines";
import { istDateKeySchema } from "@/lib/validators/phase1";

const hhmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Target time must be HH:MM (00:00–23:59).");

export const createRecipeSchema = z.object({
  title: z.string().trim().min(1, "Recipe title is required.").max(160),
  mealType: z.enum(MEAL_RECIPE_TYPES).default("ANY"),
  prepMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  calories: z.number().int().min(0).max(20_000).nullable().optional(),
  proteinGrams: z.number().int().min(0).max(1_000).nullable().optional(),
  ingredientsText: z.string().trim().max(5000).nullable().optional(),
  instructions: z.string().trim().max(8000).nullable().optional(),
  isFavorite: z.boolean().default(false),
});

export const updateRecipeSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    mealType: z.enum(MEAL_RECIPE_TYPES).optional(),
    prepMinutes: z.number().int().min(1).max(1440).nullable().optional(),
    calories: z.number().int().min(0).max(20_000).nullable().optional(),
    proteinGrams: z.number().int().min(0).max(1_000).nullable().optional(),
    ingredientsText: z.string().trim().max(5000).nullable().optional(),
    instructions: z.string().trim().max(8000).nullable().optional(),
    isFavorite: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a recipe.",
  });

export const upsertMealPlanSchema = z.object({
  planDate: istDateKeySchema,
  slot: z.enum(MEAL_SLOTS),
  recipeId: z.string().trim().min(1).nullable().optional(),
  customTitle: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  isLogged: z.boolean().optional(),
});

export const generateWeekGroceriesSchema = z.object({
  weekStartDate: istDateKeySchema,
});

export const createGroceryItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required.").max(140),
  quantity: z.string().trim().max(60).nullable().optional(),
  category: z.enum(GROCERY_CATEGORIES).default("PANTRY"),
  estimatedPaise: z.number().int().min(0).max(100_000_000).default(0),
  actualPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  isPurchased: z.boolean().default(false),
});

export const updateGroceryItemSchema = z
  .object({
    name: z.string().trim().min(1).max(140).optional(),
    quantity: z.string().trim().max(60).nullable().optional(),
    category: z.enum(GROCERY_CATEGORIES).optional(),
    estimatedPaise: z.number().int().min(0).max(100_000_000).optional(),
    actualPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
    isPurchased: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a grocery item.",
  });

export const checkoutGroceriesSchema = z.object({
  overrideTotalPaise: z
    .number()
    .int()
    .min(1, "Total bill must be greater than ₹0.")
    .max(1_000_000_000)
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  transactionDate: istDateKeySchema.optional(),
});

export const routineStepInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1, "Step title is required.").max(160),
  durationMinutes: z.number().int().min(1).max(480).nullable().optional(),
});

export const createRoutineSchema = z.object({
  title: z.string().trim().min(1, "Routine title is required.").max(140),
  routineType: z.enum(ROUTINE_TYPES).default("MORNING"),
  targetTime: hhmmSchema.nullable().optional(),
  habitId: z.string().trim().min(1).nullable().optional(),
  timeBlockId: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean().default(true),
  steps: z
    .array(routineStepInputSchema)
    .min(1, "Add at least one step to the routine.")
    .max(40),
});

export const updateRoutineSchema = z
  .object({
    title: z.string().trim().min(1).max(140).optional(),
    routineType: z.enum(ROUTINE_TYPES).optional(),
    targetTime: hhmmSchema.nullable().optional(),
    habitId: z.string().trim().min(1).nullable().optional(),
    timeBlockId: z.string().trim().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
    steps: z.array(routineStepInputSchema).min(1).max(40).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a routine.",
  });

export const toggleRoutineStepSchema = z.object({
  stepId: z.string().trim().min(1),
  logDate: istDateKeySchema,
  isCompleted: z.boolean(),
});

export const completeAllRoutineStepsSchema = z.object({
  logDate: istDateKeySchema,
  isCompleted: z.boolean().default(true),
});
