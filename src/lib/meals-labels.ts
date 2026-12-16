import type {
  GroceryCategory,
  MealRecipeType,
  MealSlot,
} from "@/db/schema/meals";
import type { RoutineType } from "@/db/schema/routines";

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  SNACK: "Snack",
  DINNER: "Dinner",
};

export const MEAL_RECIPE_TYPE_LABELS: Record<MealRecipeType, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  SNACK: "Snack",
  DINNER: "Dinner",
  ANY: "Anytime",
};

export const GROCERY_CATEGORY_LABELS: Record<GroceryCategory, string> = {
  PRODUCE: "Produce",
  DAIRY: "Dairy",
  PROTEIN: "Protein",
  GRAINS: "Grains",
  PANTRY: "Pantry",
  SNACKS: "Snacks",
  PERSONAL_CARE: "Personal Care",
  HOUSEHOLD: "Household",
};

export const ROUTINE_TYPE_LABELS: Record<RoutineType, string> = {
  MORNING: "Morning",
  NIGHT: "Night",
  SKINCARE: "Skincare",
  CUSTOM: "Custom",
};
