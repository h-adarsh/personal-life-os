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
import { transactions } from "./finance";

export const MEAL_RECIPE_TYPES = [
  "BREAKFAST",
  "LUNCH",
  "SNACK",
  "DINNER",
  "ANY",
] as const;
export type MealRecipeType = (typeof MEAL_RECIPE_TYPES)[number];

export const MEAL_SLOTS = ["BREAKFAST", "LUNCH", "SNACK", "DINNER"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const GROCERY_CATEGORIES = [
  "PRODUCE",
  "DAIRY",
  "PROTEIN",
  "GRAINS",
  "PANTRY",
  "SNACKS",
  "PERSONAL_CARE",
  "HOUSEHOLD",
] as const;
export type GroceryCategory = (typeof GROCERY_CATEGORIES)[number];

export const recipes = pgTable(
  "recipes",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    mealType: text("meal_type").$type<MealRecipeType>().notNull().default("ANY"),
    prepMinutes: integer("prep_minutes"),
    calories: integer("calories"),
    proteinGrams: integer("protein_grams"),
    ingredientsText: text("ingredients_text"),
    instructions: text("instructions"),
    isFavorite: boolean("is_favorite").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("recipes_user_fav_idx").on(table.userId, table.isFavorite)],
);

export const mealPlans = pgTable(
  "meal_plans",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    planDate: text("plan_date").notNull(),
    slot: text("slot").$type<MealSlot>().notNull(),
    recipeId: text("recipe_id").references(() => recipes.id, {
      onDelete: "set null",
    }),
    customTitle: text("custom_title"),
    notes: text("notes"),
    isLogged: boolean("is_logged").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("meal_plans_user_date_slot_uidx").on(
      table.userId,
      table.planDate,
      table.slot,
    ),
  ],
);

export const groceryItems = pgTable(
  "grocery_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: text("quantity"),
    category: text("category")
      .$type<GroceryCategory>()
      .notNull()
      .default("PANTRY"),
    estimatedPaise: integer("estimated_paise").notNull().default(0),
    actualPaise: integer("actual_paise"),
    isPurchased: boolean("is_purchased").notNull().default(false),
    checkedOutAt: timestamp("checked_out_at", { withTimezone: true }),
    transactionId: text("transaction_id").references(() => transactions.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("grocery_items_user_purchased_checked_idx").on(
      table.userId,
      table.isPurchased,
      table.checkedOutAt,
    ),
  ],
);

export type RecipeRecord = typeof recipes.$inferSelect;
export type MealPlanRecord = typeof mealPlans.$inferSelect;
export type GroceryItemRecord = typeof groceryItems.$inferSelect;
