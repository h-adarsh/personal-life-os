"use client";

import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  Pencil,
  Plus,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  Utensils,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  QuickGroceryModal,
  QuickMealPlanModal,
} from "@/components/execution/Phase4QuickModals";
import {
  EXECUTION_UPDATED_EVENT,
  notifyExecutionUpdated,
} from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  GROCERY_CATEGORIES,
  MEAL_RECIPE_TYPES,
  MEAL_SLOTS,
  type GroceryCategory,
  type MealRecipeType,
  type MealSlot,
} from "@/db/schema/meals";
import {
  formatINRFromPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from "@/lib/currency";
import { addDaysToISTDateKey, formatISTDateKeyLabel } from "@/lib/date";
import {
  GROCERY_CATEGORY_LABELS,
  MEAL_RECIPE_TYPE_LABELS,
  MEAL_SLOT_LABELS,
} from "@/lib/meals-labels";
import type {
  GroceryItemDTO,
  MealPlanDTO,
  MealsWorkspaceData,
  RecipeDTO,
} from "@/lib/services/meals";

type MealsTab = "planner" | "groceries";

interface RecipeModalProps {
  open: boolean;
  onClose: () => void;
  editingRecipe?: RecipeDTO | null;
  onSaved: () => Promise<void> | void;
}

function RecipeFormModal({
  open,
  onClose,
  editingRecipe,
  onSaved,
}: RecipeModalProps) {
  const [title, setTitle] = useState("");
  const [mealType, setMealType] = useState<MealRecipeType>("ANY");
  const [prepMinutes, setPrepMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinGrams, setProteinGrams] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingRecipe) {
      setTitle(editingRecipe.title);
      setMealType(editingRecipe.mealType);
      setPrepMinutes(
        editingRecipe.prepMinutes !== null
          ? String(editingRecipe.prepMinutes)
          : "",
      );
      setCalories(
        editingRecipe.calories !== null ? String(editingRecipe.calories) : "",
      );
      setProteinGrams(
        editingRecipe.proteinGrams !== null
          ? String(editingRecipe.proteinGrams)
          : "",
      );
      setIngredientsText(editingRecipe.ingredientsText ?? "");
      setInstructions(editingRecipe.instructions ?? "");
      setIsFavorite(editingRecipe.isFavorite);
    } else {
      setTitle("");
      setMealType("ANY");
      setPrepMinutes("");
      setCalories("");
      setProteinGrams("");
      setIngredientsText("");
      setInstructions("");
      setIsFavorite(false);
    }
    setError(null);
  }, [open, editingRecipe]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Recipe title is required.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = editingRecipe
        ? `/api/meals/recipes/${editingRecipe.id}`
        : "/api/meals/recipes";
      const response = await fetch(endpoint, {
        method: editingRecipe ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mealType,
          prepMinutes: prepMinutes.trim() ? Number(prepMinutes) : null,
          calories: calories.trim() ? Number(calories) : null,
          proteinGrams: proteinGrams.trim() ? Number(proteinGrams) : null,
          ingredientsText: ingredientsText.trim()
            ? ingredientsText.trim()
            : null,
          instructions: instructions.trim() ? instructions.trim() : null,
          isFavorite,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Failed to save recipe.");
        return;
      }
      notifyExecutionUpdated();
      await onSaved();
      onClose();
    } catch {
      setError("Network error while saving recipe.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingRecipe ? "Edit Recipe" : "New Recipe"}
      subtitle="Add newline-separated ingredients to send them directly to your grocery list."
      maxWidthClass="w-[min(36rem,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
          >
            {error}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="recipe-title"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Title
            </label>
            <input
              id="recipe-title"
              name="title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g., High-Protein Paneer Bowl"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="recipe-meal-type"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Meal Type
            </label>
            <select
              id="recipe-meal-type"
              name="mealType"
              value={mealType}
              onChange={(event) =>
                setMealType(event.target.value as MealRecipeType)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {MEAL_RECIPE_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {MEAL_RECIPE_TYPE_LABELS[mt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="recipe-prep"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Prep (min)
            </label>
            <input
              id="recipe-prep"
              name="prepMinutes"
              type="number"
              min="1"
              max="1440"
              value={prepMinutes}
              onChange={(event) => setPrepMinutes(event.target.value)}
              placeholder="20"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="recipe-calories"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Calories (kcal)
            </label>
            <input
              id="recipe-calories"
              name="calories"
              type="number"
              min="0"
              value={calories}
              onChange={(event) => setCalories(event.target.value)}
              placeholder="520"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="recipe-protein"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Protein (g)
            </label>
            <input
              id="recipe-protein"
              name="proteinGrams"
              type="number"
              min="0"
              value={proteinGrams}
              onChange={(event) => setProteinGrams(event.target.value)}
              placeholder="34"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="recipe-ingredients"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Ingredients (one per line)
          </label>
          <textarea
            id="recipe-ingredients"
            name="ingredientsText"
            rows={4}
            value={ingredientsText}
            onChange={(event) => setIngredientsText(event.target.value)}
            placeholder={"200g Paneer\n100g Spinach\n2 Tomatoes\nOlive Oil"}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="recipe-instructions"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Instructions (optional)
          </label>
          <textarea
            id="recipe-instructions"
            name="instructions"
            rows={3}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            placeholder="Quick prep steps..."
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <label
          htmlFor="recipe-favorite"
          className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <input
            id="recipe-favorite"
            name="isFavorite"
            type="checkbox"
            checked={isFavorite}
            onChange={(event) => setIsFavorite(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          Star as favorite recipe
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            {editingRecipe ? "Save Recipe" : "Create Recipe"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  purchasedItems: GroceryItemDTO[];
  suggestedTotalPaise: number;
  todayKey: string;
  onCheckedOut: (result: {
    totalPaise: number;
    itemCount: number;
  }) => Promise<void> | void;
}

function GroceryCheckoutModal({
  open,
  onClose,
  purchasedItems,
  suggestedTotalPaise,
  todayKey,
  onCheckedOut,
}: CheckoutModalProps) {
  const [billRupees, setBillRupees] = useState("");
  const [txDate, setTxDate] = useState(todayKey);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBillRupees(
      suggestedTotalPaise > 0 ? paiseToRupeesInput(suggestedTotalPaise) : "",
    );
    setTxDate(todayKey);
    setNotes("");
    setError(null);
  }, [open, suggestedTotalPaise, todayKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const overrideTotalPaise = rupeesToPaise(billRupees);
    if (overrideTotalPaise <= 0) {
      setError("Enter a final grocery bill amount greater than ₹0.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/meals/groceries/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overrideTotalPaise,
          transactionDate: txDate,
          notes: notes.trim() ? notes.trim() : null,
        }),
      });
      const payload = (await response.json()) as {
        totalPaise?: number;
        itemCount?: number;
        error?: string;
      };
      if (!response.ok || payload.totalPaise === undefined) {
        setError(payload.error ?? "Failed to check out groceries.");
        return;
      }

      notifyExecutionUpdated();
      await onCheckedOut({
        totalPaise: payload.totalPaise,
        itemCount: payload.itemCount ?? purchasedItems.length,
      });
      onClose();
    } catch {
      setError("Network error during checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Checkout Purchased Groceries to Finance"
      subtitle={`Logs a single GROCERIES expense for ${purchasedItems.length} purchased item${purchasedItems.length === 1 ? "" : "s"}.`}
      maxWidthClass="w-[min(30rem,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
          >
            {error}
          </div>
        ) : null}

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-xs space-y-1">
          <div className="flex justify-between text-[var(--text-muted)]">
            <span>Items checked off:</span>
            <span className="font-medium text-[var(--text-primary)]">
              {purchasedItems.length}
            </span>
          </div>
          <div className="flex justify-between text-[var(--text-muted)]">
            <span>Itemized sum:</span>
            <span className="font-mono font-medium text-[var(--text-primary)]">
              {formatINRFromPaise(suggestedTotalPaise)}
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="checkout-bill"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Final Bill Total (₹ INR)
            </label>
            <input
              id="checkout-bill"
              name="billRupees"
              type="number"
              min="1"
              step="0.01"
              required
              autoFocus
              value={billRupees}
              onChange={(event) => setBillRupees(event.target.value)}
              placeholder="1250"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="checkout-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Transaction Date (IST)
            </label>
            <input
              id="checkout-date"
              name="transactionDate"
              type="date"
              required
              value={txDate}
              onChange={(event) => setTxDate(event.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="checkout-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Store / Notes (optional)
          </label>
          <input
            id="checkout-notes"
            name="notes"
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="e.g., Blinkit / BigBasket weekly haul"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShoppingCart className="h-3.5 w-3.5" />
            )}
            Log Expense to Finance
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface MealsWorkspaceProps {
  initialData: MealsWorkspaceData;
}

export function MealsWorkspace({ initialData }: MealsWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<MealsWorkspaceData>(initialData);
  const [weekAnchorDate, setWeekAnchorDate] = useState(
    initialData.weekStartKey,
  );
  const [activeTab, setActiveTab] = useState<MealsTab>("planner");
  const [loadingWeek, setLoadingWeek] = useState(false);

  // Recipes filter & modals
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeDTO | null>(null);

  // Meal plan slot modal
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mealModalDate, setMealModalDate] = useState(initialData.todayKey);
  const [mealModalSlot, setMealModalSlot] = useState<MealSlot>("BREAKFAST");
  const [editingPlan, setEditingPlan] = useState<MealPlanDTO | null>(null);

  // Grocery modals & inline quick add
  const [groceryModalOpen, setGroceryModalOpen] = useState(false);
  const [editingGrocery, setEditingGrocery] = useState<GroceryItemDTO | null>(
    null,
  );
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [quickItemName, setQuickItemName] = useState("");
  const [quickItemQty, setQuickItemQty] = useState("");
  const [quickItemCat, setQuickItemCat] = useState<GroceryCategory>("PRODUCE");
  const [quickItemPrice, setQuickItemPrice] = useState("");

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<
    | { kind: "recipe"; item: RecipeDTO }
    | { kind: "grocery"; item: GroceryItemDTO }
    | null
  >(null);

  const loadWorkspace = useCallback(async (targetWeekDate: string) => {
    setLoadingWeek(true);
    try {
      const response = await fetch(
        `/api/meals?weekDate=${encodeURIComponent(targetWeekDate)}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as MealsWorkspaceData;
      if (payload && payload.weekStartKey) {
        setData(payload);
      }
    } finally {
      setLoadingWeek(false);
    }
  }, []);

  useEffect(() => {
    const handleSync = () => {
      void loadWorkspace(weekAnchorDate);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(EXECUTION_UPDATED_EVENT, handleSync);
  }, [loadWorkspace, weekAnchorDate]);

  function handleChangeWeek(deltaDays: number) {
    const nextAnchor = addDaysToISTDateKey(weekAnchorDate, deltaDays);
    setWeekAnchorDate(nextAnchor);
    void loadWorkspace(nextAnchor);
  }

  const mealPlanMap = useMemo(() => {
    const map = new Map<string, MealPlanDTO>();
    for (const plan of data.mealPlans) {
      map.set(`${plan.planDate}:${plan.slot}`, plan);
    }
    return map;
  }, [data.mealPlans]);

  const groupedGroceries = useMemo(() => {
    const groups = new Map<GroceryCategory, GroceryItemDTO[]>();
    for (const cat of GROCERY_CATEGORIES) {
      groups.set(cat, []);
    }
    for (const item of data.activeGroceries) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries()).filter(([, items]) => items.length > 0);
  }, [data.activeGroceries]);

  const purchasedItems = useMemo(
    () => data.activeGroceries.filter((item) => item.isPurchased),
    [data.activeGroceries],
  );

  const filteredRecipes = useMemo(() => {
    if (!favoritesOnly) return data.recipes;
    return data.recipes.filter((r) => r.isFavorite);
  }, [data.recipes, favoritesOnly]);

  async function handleToggleMealLogged(plan: MealPlanDTO) {
    setBusyKey(`meal-log:${plan.id}`);
    try {
      const response = await fetch("/api/meals/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate: plan.planDate,
          slot: plan.slot,
          isLogged: !plan.isLogged,
        }),
      });
      if (response.ok) {
        notifyExecutionUpdated();
        await loadWorkspace(weekAnchorDate);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleGenerateWeekGroceries() {
    setBusyKey("gen-week");
    setFeedback(null);
    try {
      const response = await fetch("/api/meals/plans/generate-groceries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStartDate: data.weekStartKey }),
      });
      const payload = (await response.json()) as {
        addedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!response.ok) {
        setFeedback(payload.error ?? "Unable to generate groceries.");
        return;
      }
      setFeedback(
        `Added ${payload.addedCount ?? 0} ingredients to Grocery List (${payload.skippedCount ?? 0} already present).`,
      );
      notifyExecutionUpdated();
      await loadWorkspace(weekAnchorDate);
      setActiveTab("groceries");
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddRecipeToGroceries(recipe: RecipeDTO) {
    setBusyKey(`recipe-groc:${recipe.id}`);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/meals/recipes/${recipe.id}/to-groceries`,
        { method: "POST" },
      );
      const payload = (await response.json()) as {
        addedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!response.ok) {
        setFeedback(payload.error ?? "Unable to add recipe ingredients.");
        return;
      }
      setFeedback(
        `Added ${payload.addedCount ?? 0} ingredients from "${recipe.title}" (${payload.skippedCount ?? 0} skipped).`,
      );
      notifyExecutionUpdated();
      await loadWorkspace(weekAnchorDate);
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleRecipeFavorite(recipe: RecipeDTO) {
    setBusyKey(`recipe-fav:${recipe.id}`);
    try {
      const response = await fetch(`/api/meals/recipes/${recipe.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: !recipe.isFavorite }),
      });
      if (response.ok) {
        await loadWorkspace(weekAnchorDate);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickAddGrocery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickItemName.trim()) return;
    setBusyKey("quick-grocery");
    try {
      const estimatedPaise = quickItemPrice.trim()
        ? Math.max(0, rupeesToPaise(quickItemPrice))
        : 0;
      const response = await fetch("/api/meals/groceries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quickItemName.trim(),
          quantity: quickItemQty.trim() ? quickItemQty.trim() : null,
          category: quickItemCat,
          estimatedPaise,
          isPurchased: false,
        }),
      });
      if (response.ok) {
        setQuickItemName("");
        setQuickItemQty("");
        setQuickItemPrice("");
        notifyExecutionUpdated();
        await loadWorkspace(weekAnchorDate);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleGroceryPurchased(item: GroceryItemDTO) {
    setBusyKey(`groc-toggle:${item.id}`);
    try {
      const response = await fetch(`/api/meals/groceries/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPurchased: !item.isPurchased }),
      });
      if (response.ok) {
        notifyExecutionUpdated();
        await loadWorkspace(weekAnchorDate);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmState) return;
    setBusyKey(`del:${confirmState.item.id}`);
    try {
      const endpoint =
        confirmState.kind === "recipe"
          ? `/api/meals/recipes/${confirmState.item.id}`
          : `/api/meals/groceries/${confirmState.item.id}`;
      const response = await fetch(endpoint, { method: "DELETE" });
      if (response.ok) {
        setConfirmState(null);
        notifyExecutionUpdated();
        await loadWorkspace(weekAnchorDate);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Daily Operations / Phase 4
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <Utensils className="h-5 w-5 text-[var(--text-muted)]" />
            Meals &amp; Groceries
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Weekly IST meal planning, recipe library, and INR grocery checkout synced to Finance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingRecipe(null);
              setRecipeModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-app)]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Recipe
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingGrocery(null);
              setGroceryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Grocery Item
          </button>
        </div>
      </header>

      {feedback ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Summary Bar */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Today&apos;s Planned Meals
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.todayPlannedCount} / 4
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {formatISTDateKeyLabel(data.todayKey, true)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Pending Groceries
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.pendingCount} items
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
            Est. {formatINRFromPaise(data.summary.pendingEstimatedPaise)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            In Cart / Purchased
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.summary.purchasedCount} items
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
            Cart total {formatINRFromPaise(data.summary.purchasedCheckoutPaise)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Saved Recipes
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {data.recipes.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {data.recipes.filter((r) => r.isFavorite).length} favorites
          </p>
        </div>
      </section>

      {/* Tabs */}
      <nav className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("planner")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "planner"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Weekly Meal Planner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("groceries")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "groceries"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShoppingBasket className="h-3.5 w-3.5" />
            Grocery List &amp; Recipes ({data.activeGroceries.length})
          </button>
        </div>

        {purchasedItems.length > 0 ? (
          <button
            type="button"
            onClick={() => setCheckoutModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Checkout to Finance (
            {formatINRFromPaise(data.summary.purchasedCheckoutPaise)})
          </button>
        ) : null}
      </nav>

      {/* Tab 1: Weekly Meal Planner */}
      {activeTab === "planner" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => handleChangeWeek(-7)}
                className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekAnchorDate(data.todayKey);
                  void loadWorkspace(data.todayKey);
                }}
                className="px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:underline"
              >
                {loadingWeek
                  ? "Loading..."
                  : `${formatISTDateKeyLabel(data.weekStartKey)} – ${formatISTDateKeyLabel(data.weekEndKey, true)}`}
              </button>
              <button
                type="button"
                onClick={() => handleChangeWeek(7)}
                className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={busyKey === "gen-week"}
              onClick={() => void handleGenerateWeekGroceries()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
            >
              {busyKey === "gen-week" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate Week&apos;s Groceries
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
            {data.weekDates.map((dKey) => {
              const isToday = dKey === data.todayKey;
              return (
                <div
                  key={dKey}
                  className={`min-w-0 rounded-xl border p-3 space-y-2.5 ${
                    isToday
                      ? "border-[var(--text-primary)] bg-[var(--bg-surface)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {formatISTDateKeyLabel(dKey)}
                    </span>
                    {isToday ? (
                      <span className="rounded bg-[var(--text-primary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--bg-surface)]">
                        Today
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    {MEAL_SLOTS.map((slot) => {
                      const plan = mealPlanMap.get(`${dKey}:${slot}`);
                      return (
                        <div
                          key={slot}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                              {MEAL_SLOT_LABELS[slot]}
                            </span>
                            {plan ? (
                              <button
                                type="button"
                                disabled={busyKey === `meal-log:${plan.id}`}
                                onClick={() => void handleToggleMealLogged(plan)}
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                  plan.isLogged
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : "border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                }`}
                                aria-label={`Toggle ${MEAL_SLOT_LABELS[slot]} logged for ${dKey}`}
                              >
                                <Check className="h-2.5 w-2.5" />
                                {plan.isLogged ? "Logged" : "Log"}
                              </button>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setMealModalDate(dKey);
                              setMealModalSlot(slot);
                              setEditingPlan(plan ?? null);
                              setMealModalOpen(true);
                            }}
                            className="mt-1 block w-full text-left"
                          >
                            {plan ? (
                              <div>
                                <p
                                  className={`text-xs font-medium ${
                                    plan.isLogged
                                      ? "text-[var(--text-muted)] line-through"
                                      : "text-[var(--text-primary)]"
                                  }`}
                                >
                                  {plan.displayTitle}
                                </p>
                                {plan.recipeCalories !== null ? (
                                  <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                                    {plan.recipeCalories} kcal
                                    {plan.recipeProteinGrams !== null
                                      ? ` · ${plan.recipeProteinGrams}g P`
                                      : ""}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                                <Plus className="h-3 w-3" />
                                Assign
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Tab 2: Grocery List & Recipes */}
      {activeTab === "groceries" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Grocery List Column */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Active Shopping List
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Check off items as purchased, then checkout to Finance in INR.
                </p>
              </div>
              <button
                type="button"
                disabled={purchasedItems.length === 0}
                onClick={() => setCheckoutModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-45"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                Checkout to Finance (
                {formatINRFromPaise(data.summary.purchasedCheckoutPaise)})
              </button>
            </div>

            {/* Inline Quick Add Grocery */}
            <form
              onSubmit={handleQuickAddGrocery}
              className="grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:grid-cols-12"
            >
              <input
                type="text"
                aria-label="Quick grocery item name"
                value={quickItemName}
                onChange={(event) => setQuickItemName(event.target.value)}
                placeholder="Add item (e.g., Paneer)..."
                className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)] outline-none sm:col-span-4"
              />
              <input
                type="text"
                aria-label="Quick grocery quantity"
                value={quickItemQty}
                onChange={(event) => setQuickItemQty(event.target.value)}
                placeholder="Qty (200g)"
                className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)] outline-none sm:col-span-2"
              />
              <select
                aria-label="Quick grocery category"
                value={quickItemCat}
                onChange={(event) =>
                  setQuickItemCat(event.target.value as GroceryCategory)
                }
                className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 text-xs text-[var(--text-primary)] sm:col-span-3"
              >
                {GROCERY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {GROCERY_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                aria-label="Quick grocery estimated price in rupees"
                value={quickItemPrice}
                onChange={(event) => setQuickItemPrice(event.target.value)}
                placeholder="₹ Est."
                className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 text-xs text-[var(--text-primary)] outline-none sm:col-span-2"
              />
              <button
                type="submit"
                disabled={
                  busyKey === "quick-grocery" || !quickItemName.trim()
                }
                className="h-8 rounded bg-[var(--text-primary)] px-2.5 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-50 sm:col-span-1"
              >
                Add
              </button>
            </form>

            {groupedGroceries.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
                <ShoppingBasket className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
                <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                  Your grocery list is empty
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Add items above or push ingredients from your saved recipes.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {groupedGroceries.map(([category, items]) => (
                  <div
                    key={category}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {GROCERY_CATEGORY_LABELS[category]}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {items.length} item{items.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border-subtle)]">
                      {items.map((item) => {
                        const displayPaise =
                          item.actualPaise ?? item.estimatedPaise;
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <button
                                type="button"
                                disabled={busyKey === `groc-toggle:${item.id}`}
                                onClick={() =>
                                  void handleToggleGroceryPurchased(item)
                                }
                                aria-label={`Toggle ${item.name} purchased`}
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                  item.isPurchased
                                    ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-app)]"
                                }`}
                              >
                                {item.isPurchased ? (
                                  <Check className="h-3 w-3" />
                                ) : null}
                              </button>

                              <div className="min-w-0">
                                <p
                                  className={`truncate text-xs font-medium ${
                                    item.isPurchased
                                      ? "text-[var(--text-muted)] line-through"
                                      : "text-[var(--text-primary)]"
                                  }`}
                                >
                                  {item.name}
                                </p>
                                {item.quantity ? (
                                  <p className="text-[11px] text-[var(--text-muted)]">
                                    {item.quantity}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono text-[var(--text-primary)] tabular-nums">
                                {displayPaise > 0
                                  ? formatINRFromPaise(displayPaise)
                                  : "₹0"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGrocery(item);
                                  setGroceryModalOpen(true);
                                }}
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({ kind: "grocery", item })
                                }
                                className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Checked-out history */}
            {data.checkedOutHistory.length > 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Recently Checked Out to Finance
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {data.checkedOutHistory.map((item) => (
                    <span
                      key={item.id}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]"
                    >
                      {item.name}
                      {item.quantity ? ` (${item.quantity})` : ""}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Saved Recipes Column */}
          <section className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--text-muted)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Saved Recipes
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFavoritesOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    favoritesOnly
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                  }`}
                >
                  <Star className="h-3 w-3" />
                  Favorites
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecipe(null);
                    setRecipeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-app)]"
                >
                  <Plus className="h-3 w-3" />
                  Recipe
                </button>
              </div>
            </div>

            {filteredRecipes.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  {favoritesOnly
                    ? "No favorite recipes starred yet"
                    : "No saved recipes yet"}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Save recipes with ingredients to populate weekly meal plans and grocery lists in 1 click.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredRecipes.map((recipe) => (
                  <article
                    key={recipe.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {recipe.title}
                          </h3>
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                            {MEAL_RECIPE_TYPE_LABELS[recipe.mealType]}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                          {recipe.prepMinutes !== null ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {recipe.prepMinutes}m
                            </span>
                          ) : null}
                          {recipe.calories !== null ? (
                            <span className="inline-flex items-center gap-1">
                              <Flame className="h-3 w-3 text-amber-500" />
                              {recipe.calories} kcal
                            </span>
                          ) : null}
                          {recipe.proteinGrams !== null ? (
                            <span>{recipe.proteinGrams}g protein</span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyKey === `recipe-fav:${recipe.id}`}
                          onClick={() => void handleToggleRecipeFavorite(recipe)}
                          aria-label={`Favorite ${recipe.title}`}
                          className={`rounded p-1.5 ${
                            recipe.isFavorite
                              ? "text-amber-500"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            fill={recipe.isFavorite ? "currentColor" : "none"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecipe(recipe);
                            setRecipeModalOpen(true);
                          }}
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                          aria-label={`Edit ${recipe.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({ kind: "recipe", item: recipe })
                          }
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                          aria-label={`Delete ${recipe.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {recipe.ingredientsText ? (
                      <p className="whitespace-pre-line rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-2 text-[11px] text-[var(--text-muted)]">
                        {recipe.ingredientsText}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={
                          busyKey === `recipe-groc:${recipe.id}` ||
                          !recipe.ingredientsText
                        }
                        onClick={() => void handleAddRecipeToGroceries(recipe)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-45"
                      >
                        <ShoppingBasket className="h-3 w-3" />
                        Add Ingredients to Grocery List
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Modals */}
      <RecipeFormModal
        open={recipeModalOpen}
        onClose={() => {
          setRecipeModalOpen(false);
          setEditingRecipe(null);
        }}
        editingRecipe={editingRecipe}
        onSaved={() => loadWorkspace(weekAnchorDate)}
      />

      <QuickMealPlanModal
        open={mealModalOpen}
        onClose={() => {
          setMealModalOpen(false);
          setEditingPlan(null);
        }}
        defaultDate={mealModalDate}
        defaultSlot={mealModalSlot}
        existingPlan={editingPlan}
        recipes={data.recipes}
        onSaved={() => void loadWorkspace(weekAnchorDate)}
      />

      <QuickGroceryModal
        open={groceryModalOpen}
        onClose={() => {
          setGroceryModalOpen(false);
          setEditingGrocery(null);
        }}
        editingItem={editingGrocery}
        onSaved={() => void loadWorkspace(weekAnchorDate)}
      />

      <GroceryCheckoutModal
        open={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        purchasedItems={purchasedItems}
        suggestedTotalPaise={data.summary.purchasedCheckoutPaise}
        todayKey={data.todayKey}
        onCheckedOut={async (res) => {
          setFeedback(
            `Checked out ${res.itemCount} item${res.itemCount === 1 ? "" : "s"} (${formatINRFromPaise(res.totalPaise)}) to Finance under Groceries.`,
          );
          await loadWorkspace(weekAnchorDate);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => void handleConfirmDelete()}
        loading={Boolean(busyKey?.startsWith("del:"))}
        title={
          confirmState?.kind === "recipe"
            ? "Delete recipe?"
            : "Delete grocery item?"
        }
        description={
          confirmState?.kind === "recipe"
            ? `This will permanently delete "${confirmState.item.title}". Planned meal slots using it will become unassigned.`
            : confirmState?.kind === "grocery"
              ? `Remove "${confirmState.item.name}" from your grocery list?`
              : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
