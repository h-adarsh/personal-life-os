import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
} from "drizzle-orm";
import { db } from "@/db";
import { transactions } from "@/db/schema/finance";
import {
  groceryItems,
  mealPlans,
  recipes,
  type GroceryCategory,
  type GroceryItemRecord,
  type MealPlanRecord,
  type MealRecipeType,
  type MealSlot,
  type RecipeRecord,
} from "@/db/schema/meals";
import {
  addDaysToISTDateKey,
  getISTDateKey,
  getISTWeekKey,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";

export interface RecipeDTO {
  id: string;
  title: string;
  mealType: MealRecipeType;
  prepMinutes: number | null;
  calories: number | null;
  proteinGrams: number | null;
  ingredientsText: string | null;
  instructions: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MealPlanDTO {
  id: string;
  planDate: string;
  slot: MealSlot;
  recipeId: string | null;
  recipeTitle: string | null;
  recipeMealType: MealRecipeType | null;
  recipeCalories: number | null;
  recipeProteinGrams: number | null;
  customTitle: string | null;
  displayTitle: string;
  notes: string | null;
  isLogged: boolean;
  updatedAt: string;
}

export interface GroceryItemDTO {
  id: string;
  name: string;
  quantity: string | null;
  category: GroceryCategory;
  estimatedPaise: number;
  actualPaise: number | null;
  isPurchased: boolean;
  checkedOutAt: string | null;
  transactionId: string | null;
  createdAt: string;
}

export interface MealsWorkspaceData {
  todayKey: string;
  weekStartKey: string;
  weekEndKey: string;
  weekDates: string[];
  recipes: RecipeDTO[];
  mealPlans: MealPlanDTO[];
  activeGroceries: GroceryItemDTO[];
  checkedOutHistory: GroceryItemDTO[];
  summary: {
    pendingCount: number;
    purchasedCount: number;
    pendingEstimatedPaise: number;
    purchasedCheckoutPaise: number;
    todayPlannedCount: number;
  };
}

function serializeRecipe(row: RecipeRecord): RecipeDTO {
  return {
    id: row.id,
    title: row.title,
    mealType: row.mealType,
    prepMinutes: row.prepMinutes ?? null,
    calories: row.calories ?? null,
    proteinGrams: row.proteinGrams ?? null,
    ingredientsText: row.ingredientsText ?? null,
    instructions: row.instructions ?? null,
    isFavorite: row.isFavorite,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeGroceryItem(row: GroceryItemRecord): GroceryItemDTO {
  return {
    id: row.id,
    name: row.name,
    quantity: row.quantity ?? null,
    category: row.category,
    estimatedPaise: row.estimatedPaise,
    actualPaise: row.actualPaise ?? null,
    isPurchased: row.isPurchased,
    checkedOutAt: row.checkedOutAt ? row.checkedOutAt.toISOString() : null,
    transactionId: row.transactionId ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeMealPlan(
  row: MealPlanRecord,
  recipeMap: Map<string, RecipeRecord>,
): MealPlanDTO {
  const recipe = row.recipeId ? recipeMap.get(row.recipeId) : undefined;
  const displayTitle =
    recipe?.title ?? row.customTitle ?? "Planned Meal";
  return {
    id: row.id,
    planDate: row.planDate,
    slot: row.slot,
    recipeId: row.recipeId ?? null,
    recipeTitle: recipe?.title ?? null,
    recipeMealType: recipe?.mealType ?? null,
    recipeCalories: recipe?.calories ?? null,
    recipeProteinGrams: recipe?.proteinGrams ?? null,
    customTitle: row.customTitle ?? null,
    displayTitle,
    notes: row.notes ?? null,
    isLogged: row.isLogged,
    updatedAt: row.updatedAt.toISOString(),
  };
}

interface ParsedIngredient {
  name: string;
  quantity: string | null;
  category: GroceryCategory;
}

const CATEGORY_HINTS: Array<{ re: RegExp; category: GroceryCategory }> = [
  {
    re: /\b(milk|curd|yogurt|paneer|cheese|butter|ghee|cream|whey)\b/i,
    category: "DAIRY",
  },
  {
    re: /\b(chicken|egg|eggs|fish|salmon|tofu|lentil|dal|rajma|chickpea|chana|soy|meat|mutton|prawn)\b/i,
    category: "PROTEIN",
  },
  {
    re: /\b(rice|oats|bread|roti|atta|flour|wheat|quinoa|pasta|noodle|poha|suji|millets?)\b/i,
    category: "GRAINS",
  },
  {
    re: /\b(spinach|palak|tomato|tomatoes|onion|onions|potato|potatoes|garlic|ginger|apple|banana|berry|berries|lemon|cucumber|carrot|broccoli|avocado|pepper|chilli|coriander|lettuce|fruit|veg)\b/i,
    category: "PRODUCE",
  },
  {
    re: /\b(nut|nuts|almond|walnut|chips|cookie|chocolate|bar|popcorn|makhana)\b/i,
    category: "SNACKS",
  },
  {
    re: /\b(soap|shampoo|cleanser|moisturizer|sunscreen|toothpaste|brush|serum|face wash)\b/i,
    category: "PERSONAL_CARE",
  },
  {
    re: /\b(detergent|tissue|foil|sponge|cleaner|trash bag|dishwash)\b/i,
    category: "HOUSEHOLD",
  },
];

function inferGroceryCategory(name: string): GroceryCategory {
  for (const hint of CATEGORY_HINTS) {
    if (hint.re.test(name)) return hint.category;
  }
  return "PANTRY";
}

/**
 * Parses lines like:
 * - "Paneer - 200g"
 * - "200g Paneer"
 * - "2 kg Tomatoes"
 * - "Olive oil"
 */
export function parseIngredientsText(text: string): ParsedIngredient[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((line) => line.length > 0);

  const results: ParsedIngredient[] = [];
  for (const line of lines) {
    // Pattern 1: "Item - Quantity" or "Item: Quantity" or "Item (Quantity)"
    const dashMatch = /^(.+?)\s*[-–:|]\s*(.+)$/.exec(line);
    if (dashMatch && dashMatch[1] && dashMatch[2]) {
      const name = dashMatch[1].trim().slice(0, 140);
      const quantity = dashMatch[2].trim().slice(0, 60);
      if (name) {
        results.push({
          name,
          quantity: quantity || null,
          category: inferGroceryCategory(name),
        });
        continue;
      }
    }

    const parenMatch = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(line);
    if (parenMatch && parenMatch[1] && parenMatch[2]) {
      const name = parenMatch[1].trim().slice(0, 140);
      const quantity = parenMatch[2].trim().slice(0, 60);
      if (name) {
        results.push({
          name,
          quantity: quantity || null,
          category: inferGroceryCategory(name),
        });
        continue;
      }
    }

    // Pattern 2: Leading quantity "200g Paneer" or "2 kg Rice" or "4 Eggs"
    const qtyPrefixMatch =
      /^(\d+(?:\.\d+)?\s*(?:kg|g|gm|gms|mg|l|ml|pcs?|pieces?|pack|packs|cup|cups|tbsp|tsp|dozen|bunch)?)\s+([a-zA-Z].+)$/i.exec(
        line,
      );
    if (qtyPrefixMatch && qtyPrefixMatch[1] && qtyPrefixMatch[2]) {
      const quantity = qtyPrefixMatch[1].trim().slice(0, 60);
      const name = qtyPrefixMatch[2].trim().slice(0, 140);
      if (name) {
        results.push({
          name,
          quantity: quantity || null,
          category: inferGroceryCategory(name),
        });
        continue;
      }
    }

    const cleanName = line.slice(0, 140);
    results.push({
      name: cleanName,
      quantity: null,
      category: inferGroceryCategory(cleanName),
    });
  }

  return results;
}

export async function getMealsWorkspaceData(
  userId: string,
  anchorDateKey: string = getISTDateKey(),
): Promise<MealsWorkspaceData> {
  const todayKey = getISTDateKey();
  const weekStartKey = getISTWeekKey(anchorDateKey);
  const weekDates = Array.from({ length: 7 }, (_, i) =>
    addDaysToISTDateKey(weekStartKey, i),
  );
  const weekEndKey = weekDates[6] ?? addDaysToISTDateKey(weekStartKey, 6);

  const [recipeRows, planRows, activeGroceryRows, historyGroceryRows] =
    await Promise.all([
      db
        .select()
        .from(recipes)
        .where(eq(recipes.userId, userId))
        .orderBy(desc(recipes.isFavorite), desc(recipes.updatedAt)),
      db
        .select()
        .from(mealPlans)
        .where(
          and(
            eq(mealPlans.userId, userId),
            gte(mealPlans.planDate, weekStartKey),
            lte(mealPlans.planDate, weekEndKey),
          ),
        )
        .orderBy(asc(mealPlans.planDate)),
      db
        .select()
        .from(groceryItems)
        .where(
          and(
            eq(groceryItems.userId, userId),
            isNull(groceryItems.checkedOutAt),
          ),
        )
        .orderBy(
          asc(groceryItems.isPurchased),
          asc(groceryItems.category),
          desc(groceryItems.createdAt),
        ),
      db
        .select()
        .from(groceryItems)
        .where(
          and(
            eq(groceryItems.userId, userId),
            isNotNull(groceryItems.checkedOutAt),
          ),
        )
        .orderBy(desc(groceryItems.checkedOutAt))
        .limit(20),
    ]);

  const recipeMap = new Map(recipeRows.map((r) => [r.id, r]));

  const serializedPlans = planRows.map((row) =>
    serializeMealPlan(row, recipeMap),
  );
  const activeGroceries = activeGroceryRows.map(serializeGroceryItem);

  let pendingCount = 0;
  let purchasedCount = 0;
  let pendingEstimatedPaise = 0;
  let purchasedCheckoutPaise = 0;

  for (const item of activeGroceries) {
    if (item.isPurchased) {
      purchasedCount += 1;
      purchasedCheckoutPaise += item.actualPaise ?? item.estimatedPaise;
    } else {
      pendingCount += 1;
      pendingEstimatedPaise += item.estimatedPaise;
    }
  }

  const todayPlannedCount = serializedPlans.filter(
    (p) => p.planDate === todayKey,
  ).length;

  return {
    todayKey,
    weekStartKey,
    weekEndKey,
    weekDates,
    recipes: recipeRows.map(serializeRecipe),
    mealPlans: serializedPlans,
    activeGroceries,
    checkedOutHistory: historyGroceryRows.map(serializeGroceryItem),
    summary: {
      pendingCount,
      purchasedCount,
      pendingEstimatedPaise,
      purchasedCheckoutPaise,
      todayPlannedCount,
    },
  };
}

export async function createRecipeForUser(
  userId: string,
  input: {
    title: string;
    mealType?: MealRecipeType;
    prepMinutes?: number | null;
    calories?: number | null;
    proteinGrams?: number | null;
    ingredientsText?: string | null;
    instructions?: string | null;
    isFavorite?: boolean;
  },
): Promise<RecipeDTO> {
  const [created] = await db
    .insert(recipes)
    .values({
      userId,
      title: input.title,
      mealType: input.mealType ?? "ANY",
      prepMinutes: input.prepMinutes ?? null,
      calories: input.calories ?? null,
      proteinGrams: input.proteinGrams ?? null,
      ingredientsText: input.ingredientsText ?? null,
      instructions: input.instructions ?? null,
      isFavorite: input.isFavorite ?? false,
    })
    .returning();

  if (!created) throw new DomainError("Failed to create recipe.", 500);
  return serializeRecipe(created);
}

export async function updateRecipeForUser(
  userId: string,
  recipeId: string,
  patch: Partial<{
    title: string;
    mealType: MealRecipeType;
    prepMinutes: number | null;
    calories: number | null;
    proteinGrams: number | null;
    ingredientsText: string | null;
    instructions: string | null;
    isFavorite: boolean;
  }>,
): Promise<RecipeDTO> {
  const [updated] = await db
    .update(recipes)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.mealType !== undefined ? { mealType: patch.mealType } : {}),
      ...(patch.prepMinutes !== undefined
        ? { prepMinutes: patch.prepMinutes }
        : {}),
      ...(patch.calories !== undefined ? { calories: patch.calories } : {}),
      ...(patch.proteinGrams !== undefined
        ? { proteinGrams: patch.proteinGrams }
        : {}),
      ...(patch.ingredientsText !== undefined
        ? { ingredientsText: patch.ingredientsText }
        : {}),
      ...(patch.instructions !== undefined
        ? { instructions: patch.instructions }
        : {}),
      ...(patch.isFavorite !== undefined
        ? { isFavorite: patch.isFavorite }
        : {}),
    })
    .where(and(eq(recipes.id, recipeId), eq(recipes.userId, userId)))
    .returning();

  if (!updated) throw new DomainError("Recipe not found.", 404);
  return serializeRecipe(updated);
}

export async function deleteRecipeForUser(
  userId: string,
  recipeId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.userId, userId)))
    .returning({ id: recipes.id });

  if (!deleted) throw new DomainError("Recipe not found.", 404);
  return deleted.id;
}

export async function upsertMealPlanForUser(
  userId: string,
  input: {
    planDate: string;
    slot: MealSlot;
    recipeId?: string | null;
    customTitle?: string | null;
    notes?: string | null;
    isLogged?: boolean;
  },
): Promise<{ mealPlan: MealPlanDTO | null; cleared: boolean }> {
  const cleanCustom = input.customTitle?.trim() || null;
  const cleanNotes = input.notes?.trim() || null;

  if (!input.recipeId && !cleanCustom && input.isLogged === undefined) {
    await db
      .delete(mealPlans)
      .where(
        and(
          eq(mealPlans.userId, userId),
          eq(mealPlans.planDate, input.planDate),
          eq(mealPlans.slot, input.slot),
        ),
      );
    return { mealPlan: null, cleared: true };
  }

  let linkedRecipe: RecipeRecord | null = null;
  if (input.recipeId) {
    const [r] = await db
      .select()
      .from(recipes)
      .where(and(eq(recipes.id, input.recipeId), eq(recipes.userId, userId)));
    if (!r) throw new DomainError("Selected recipe not found.", 404);
    linkedRecipe = r;
  }

  const [existing] = await db
    .select()
    .from(mealPlans)
    .where(
      and(
        eq(mealPlans.userId, userId),
        eq(mealPlans.planDate, input.planDate),
        eq(mealPlans.slot, input.slot),
      ),
    );

  if (!existing && !linkedRecipe && !cleanCustom) {
    throw new DomainError(
      "Choose a recipe or enter a meal title to plan this slot.",
      400,
    );
  }

  const [saved] = await db
    .insert(mealPlans)
    .values({
      userId,
      planDate: input.planDate,
      slot: input.slot,
      recipeId: linkedRecipe ? linkedRecipe.id : null,
      customTitle: linkedRecipe ? null : cleanCustom,
      notes: cleanNotes,
      isLogged: input.isLogged ?? false,
    })
    .onConflictDoUpdate({
      target: [mealPlans.userId, mealPlans.planDate, mealPlans.slot],
      set: {
        ...(input.recipeId !== undefined
          ? {
              recipeId: linkedRecipe ? linkedRecipe.id : null,
              ...(linkedRecipe ? { customTitle: null } : {}),
            }
          : {}),
        ...(input.customTitle !== undefined
          ? { customTitle: cleanCustom }
          : {}),
        ...(input.notes !== undefined ? { notes: cleanNotes } : {}),
        ...(input.isLogged !== undefined ? { isLogged: input.isLogged } : {}),
        updatedAt: nowUTC(),
      },
    })
    .returning();

  if (!saved) throw new DomainError("Failed to save meal plan.", 500);

  const recipeMap = new Map<string, RecipeRecord>();
  if (saved.recipeId) {
    if (linkedRecipe && linkedRecipe.id === saved.recipeId) {
      recipeMap.set(linkedRecipe.id, linkedRecipe);
    } else {
      const [r] = await db
        .select()
        .from(recipes)
        .where(and(eq(recipes.id, saved.recipeId), eq(recipes.userId, userId)));
      if (r) recipeMap.set(r.id, r);
    }
  }

  return { mealPlan: serializeMealPlan(saved, recipeMap), cleared: false };
}

async function insertMissingIngredientsForUser(
  userId: string,
  ingredients: ParsedIngredient[],
): Promise<{ addedItems: GroceryItemDTO[]; skippedCount: number }> {
  if (ingredients.length === 0) {
    return { addedItems: [], skippedCount: 0 };
  }

  const existingActive = await db
    .select({ name: groceryItems.name })
    .from(groceryItems)
    .where(
      and(
        eq(groceryItems.userId, userId),
        eq(groceryItems.isPurchased, false),
        isNull(groceryItems.checkedOutAt),
      ),
    );

  const existingNames = new Set(
    existingActive.map((row) => row.name.trim().toLowerCase()),
  );

  const toInsert: ParsedIngredient[] = [];
  let skippedCount = 0;

  for (const ing of ingredients) {
    const normalized = ing.name.trim().toLowerCase();
    if (!normalized || existingNames.has(normalized)) {
      skippedCount += 1;
      continue;
    }
    existingNames.add(normalized);
    toInsert.push(ing);
  }

  if (toInsert.length === 0) {
    return { addedItems: [], skippedCount };
  }

  const inserted = await db
    .insert(groceryItems)
    .values(
      toInsert.map((item) => ({
        userId,
        name: item.name,
        quantity: item.quantity,
        category: item.category,
        estimatedPaise: 0,
        isPurchased: false,
      })),
    )
    .returning();

  return {
    addedItems: inserted.map(serializeGroceryItem),
    skippedCount,
  };
}

export async function addRecipeIngredientsToGroceryForUser(
  userId: string,
  recipeId: string,
): Promise<{
  recipeTitle: string;
  addedCount: number;
  skippedCount: number;
}> {
  const [recipe] = await db
    .select()
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.userId, userId)));

  if (!recipe) throw new DomainError("Recipe not found.", 404);
  if (!recipe.ingredientsText || !recipe.ingredientsText.trim()) {
    throw new DomainError(
      "This recipe has no ingredients listed yet.",
      400,
    );
  }

  const parsed = parseIngredientsText(recipe.ingredientsText);
  const { addedItems, skippedCount } = await insertMissingIngredientsForUser(
    userId,
    parsed,
  );

  return {
    recipeTitle: recipe.title,
    addedCount: addedItems.length,
    skippedCount,
  };
}

export async function generateWeekGroceriesForUser(
  userId: string,
  weekDateKey: string,
): Promise<{ addedCount: number; skippedCount: number }> {
  const weekStartKey = getISTWeekKey(weekDateKey);
  const weekEndKey = addDaysToISTDateKey(weekStartKey, 6);

  const weekPlans = await db
    .select({ recipeId: mealPlans.recipeId })
    .from(mealPlans)
    .where(
      and(
        eq(mealPlans.userId, userId),
        gte(mealPlans.planDate, weekStartKey),
        lte(mealPlans.planDate, weekEndKey),
        isNotNull(mealPlans.recipeId),
      ),
    );

  const recipeIds = Array.from(
    new Set(
      weekPlans
        .map((p) => p.recipeId)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (recipeIds.length === 0) {
    throw new DomainError(
      "No saved recipes are linked to this week's meal plan yet.",
      400,
    );
  }

  const linkedRecipes = await db
    .select({ ingredientsText: recipes.ingredientsText })
    .from(recipes)
    .where(
      and(eq(recipes.userId, userId), inArray(recipes.id, recipeIds)),
    );

  const allIngredients: ParsedIngredient[] = [];
  for (const r of linkedRecipes) {
    if (r.ingredientsText) {
      allIngredients.push(...parseIngredientsText(r.ingredientsText));
    }
  }

  if (allIngredients.length === 0) {
    throw new DomainError(
      "Linked recipes for this week do not have ingredients listed.",
      400,
    );
  }

  const { addedItems, skippedCount } = await insertMissingIngredientsForUser(
    userId,
    allIngredients,
  );

  return { addedCount: addedItems.length, skippedCount };
}

export async function createGroceryItemForUser(
  userId: string,
  input: {
    name: string;
    quantity?: string | null;
    category?: GroceryCategory;
    estimatedPaise?: number;
    actualPaise?: number | null;
    isPurchased?: boolean;
  },
): Promise<GroceryItemDTO> {
  const [created] = await db
    .insert(groceryItems)
    .values({
      userId,
      name: input.name,
      quantity: input.quantity ?? null,
      category: input.category ?? "PANTRY",
      estimatedPaise: input.estimatedPaise ?? 0,
      actualPaise: input.actualPaise ?? null,
      isPurchased: input.isPurchased ?? false,
    })
    .returning();

  if (!created) throw new DomainError("Failed to add grocery item.", 500);
  return serializeGroceryItem(created);
}

export async function updateGroceryItemForUser(
  userId: string,
  itemId: string,
  patch: Partial<{
    name: string;
    quantity: string | null;
    category: GroceryCategory;
    estimatedPaise: number;
    actualPaise: number | null;
    isPurchased: boolean;
  }>,
): Promise<GroceryItemDTO> {
  const [updated] = await db
    .update(groceryItems)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.quantity !== undefined ? { quantity: patch.quantity } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.estimatedPaise !== undefined
        ? { estimatedPaise: patch.estimatedPaise }
        : {}),
      ...(patch.actualPaise !== undefined
        ? { actualPaise: patch.actualPaise }
        : {}),
      ...(patch.isPurchased !== undefined
        ? { isPurchased: patch.isPurchased }
        : {}),
    })
    .where(and(eq(groceryItems.id, itemId), eq(groceryItems.userId, userId)))
    .returning();

  if (!updated) throw new DomainError("Grocery item not found.", 404);
  return serializeGroceryItem(updated);
}

export async function deleteGroceryItemForUser(
  userId: string,
  itemId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(groceryItems)
    .where(and(eq(groceryItems.id, itemId), eq(groceryItems.userId, userId)))
    .returning({ id: groceryItems.id });

  if (!deleted) throw new DomainError("Grocery item not found.", 404);
  return deleted.id;
}

export async function checkoutGroceriesToFinanceForUser(
  userId: string,
  input: {
    overrideTotalPaise?: number;
    notes?: string | null;
    transactionDate?: string;
  },
): Promise<{
  transactionId: string;
  totalPaise: number;
  itemCount: number;
  transactionDate: string;
}> {
  const txDate = input.transactionDate ?? getISTDateKey();
  const checkedAt = nowUTC();

  const outcome = await db.transaction(async (tx) => {
    const purchased = await tx
      .select()
      .from(groceryItems)
      .where(
        and(
          eq(groceryItems.userId, userId),
          eq(groceryItems.isPurchased, true),
          isNull(groceryItems.transactionId),
          isNull(groceryItems.checkedOutAt),
        ),
      );

    if (purchased.length === 0) {
      throw new DomainError(
        "Mark at least one grocery item as purchased before checking out.",
        400,
      );
    }

    const summedPaise = purchased.reduce(
      (sum, item) => sum + (item.actualPaise ?? item.estimatedPaise),
      0,
    );
    const totalPaise = input.overrideTotalPaise ?? summedPaise;

    if (totalPaise <= 0) {
      throw new DomainError(
        "Enter a checkout bill amount greater than ₹0.",
        400,
      );
    }

    const itemCount = purchased.length;
    const itemSummary = purchased
      .slice(0, 5)
      .map((item) => item.name)
      .join(", ");
    const autoNotes =
      input.notes?.trim() ||
      `Items (${itemCount}): ${itemSummary}${itemCount > 5 ? ", ..." : ""}`;

    const [createdTx] = await tx
      .insert(transactions)
      .values({
        userId,
        type: "EXPENSE",
        amountPaise: totalPaise,
        category: "GROCERIES",
        title: `Grocery Run (${itemCount} ${itemCount === 1 ? "item" : "items"})`,
        notes: autoNotes,
        transactionDate: txDate,
        sourceModule: "GROCERY",
        sourceId: `grocery-${txDate}`,
      })
      .returning();

    if (!createdTx) {
      throw new DomainError("Failed to log grocery expense.", 500);
    }

    await tx
      .update(groceryItems)
      .set({
        checkedOutAt: checkedAt,
        transactionId: createdTx.id,
      })
      .where(
        and(
          eq(groceryItems.userId, userId),
          inArray(
            groceryItems.id,
            purchased.map((p) => p.id),
          ),
        ),
      );

    return {
      transactionId: createdTx.id,
      totalPaise,
      itemCount,
      occurredAtUtc: createdTx.createdAt.toISOString(),
    };
  });

  const checkedOutAtUtc = checkedAt.toISOString();
  await Promise.all([
    eventBus.emit("GROCERY_CHECKED_OUT", {
      listId: "active-groceries",
      totalAmount: outcome.totalPaise / 100,
      currency: "INR",
      itemCount: outcome.itemCount,
      checkedOutAtUtc,
    }),
    eventBus.emit("EXPENSE_LOGGED", {
      transactionId: outcome.transactionId,
      amount: outcome.totalPaise / 100,
      category: "GROCERIES",
      occurredAtUtc: outcome.occurredAtUtc,
    }),
  ]);

  return {
    transactionId: outcome.transactionId,
    totalPaise: outcome.totalPaise,
    itemCount: outcome.itemCount,
    transactionDate: txDate,
  };
}
