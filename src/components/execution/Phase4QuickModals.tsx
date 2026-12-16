"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { notifyExecutionUpdated } from "@/components/execution/QuickCreateModals";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  GROCERY_CATEGORIES,
  MEAL_SLOTS,
  type GroceryCategory,
  type MealSlot,
} from "@/db/schema/meals";
import { paiseToRupeesInput, rupeesToPaise } from "@/lib/currency";
import { getISTDateKey } from "@/lib/date";
import {
  GROCERY_CATEGORY_LABELS,
  MEAL_SLOT_LABELS,
} from "@/lib/meals-labels";
import type {
  GroceryItemDTO,
  MealPlanDTO,
  MealsWorkspaceData,
  RecipeDTO,
} from "@/lib/services/meals";

interface QuickGroceryModalProps {
  open: boolean;
  onClose: () => void;
  editingItem?: GroceryItemDTO | null;
  onSaved?: (item: GroceryItemDTO) => void;
}

export function QuickGroceryModal({
  open,
  onClose,
  editingItem,
  onSaved,
}: QuickGroceryModalProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState<GroceryCategory>("PRODUCE");
  const [estimatedRupees, setEstimatedRupees] = useState("");
  const [actualRupees, setActualRupees] = useState("");
  const [isPurchased, setIsPurchased] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name);
      setQuantity(editingItem.quantity ?? "");
      setCategory(editingItem.category);
      setEstimatedRupees(
        editingItem.estimatedPaise > 0
          ? paiseToRupeesInput(editingItem.estimatedPaise)
          : "",
      );
      setActualRupees(
        editingItem.actualPaise !== null
          ? paiseToRupeesInput(editingItem.actualPaise)
          : "",
      );
      setIsPurchased(editingItem.isPurchased);
    } else {
      setName("");
      setQuantity("");
      setCategory("PRODUCE");
      setEstimatedRupees("");
      setActualRupees("");
      setIsPurchased(false);
    }
    setError(null);
  }, [open, editingItem]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Item name is required.");
      return;
    }

    const estimatedPaise = estimatedRupees.trim()
      ? Math.max(0, rupeesToPaise(estimatedRupees))
      : 0;
    const actualPaise = actualRupees.trim()
      ? Math.max(0, rupeesToPaise(actualRupees))
      : null;

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = editingItem
        ? `/api/meals/groceries/${editingItem.id}`
        : "/api/meals/groceries";
      const response = await fetch(endpoint, {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          quantity: quantity.trim() ? quantity.trim() : null,
          category,
          estimatedPaise,
          actualPaise,
          isPurchased,
        }),
      });
      const payload = (await response.json()) as {
        item?: GroceryItemDTO;
        error?: string;
      };
      if (!response.ok || !payload.item) {
        setError(payload.error ?? "Failed to save grocery item.");
        return;
      }

      onSaved?.(payload.item);
      notifyExecutionUpdated();
      router.refresh();
      onClose();
    } catch {
      setError("Network error while saving grocery item.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingItem ? "Edit Grocery Item" : "Add Grocery Item"}
      subtitle="Track quantities, category, and INR estimates before checkout."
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

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="grocery-name"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Item Name
            </label>
            <input
              id="grocery-name"
              name="name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g., Rolled Oats, Paneer"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="grocery-quantity"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Quantity
            </label>
            <input
              id="grocery-quantity"
              name="quantity"
              type="text"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="1 kg, 2 packs"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="grocery-category"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Category
            </label>
            <select
              id="grocery-category"
              name="category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as GroceryCategory)
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {GROCERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {GROCERY_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="grocery-estimated"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Est. Price (₹)
            </label>
            <input
              id="grocery-estimated"
              name="estimatedRupees"
              type="number"
              min="0"
              step="0.01"
              value={estimatedRupees}
              onChange={(event) => setEstimatedRupees(event.target.value)}
              placeholder="180"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="grocery-actual"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Actual (₹)
            </label>
            <input
              id="grocery-actual"
              name="actualRupees"
              type="number"
              min="0"
              step="0.01"
              value={actualRupees}
              onChange={(event) => setActualRupees(event.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        </div>

        <label
          htmlFor="grocery-purchased"
          className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <input
            id="grocery-purchased"
            name="isPurchased"
            type="checkbox"
            checked={isPurchased}
            onChange={(event) => setIsPurchased(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          Already in cart / purchased (ready for Finance checkout)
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
            {editingItem ? "Save Item" : "Add to List"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface QuickMealPlanModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultSlot?: MealSlot;
  existingPlan?: MealPlanDTO | null;
  recipes?: RecipeDTO[];
  onSaved?: () => void;
}

export function QuickMealPlanModal({
  open,
  onClose,
  defaultDate,
  defaultSlot = "LUNCH",
  existingPlan,
  recipes: providedRecipes,
  onSaved,
}: QuickMealPlanModalProps) {
  const router = useRouter();
  const [planDate, setPlanDate] = useState(defaultDate ?? getISTDateKey());
  const [slot, setSlot] = useState<MealSlot>(defaultSlot);
  const [recipeId, setRecipeId] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [isLogged, setIsLogged] = useState(false);
  const [recipeOptions, setRecipeOptions] = useState<RecipeDTO[]>(
    providedRecipes ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlanDate(existingPlan?.planDate ?? defaultDate ?? getISTDateKey());
    setSlot(existingPlan?.slot ?? defaultSlot);
    setRecipeId(existingPlan?.recipeId ?? "");
    setCustomTitle(existingPlan?.customTitle ?? "");
    setNotes(existingPlan?.notes ?? "");
    setIsLogged(existingPlan?.isLogged ?? false);
    setError(null);

    if (providedRecipes) {
      setRecipeOptions(providedRecipes);
    } else {
      void fetch(`/api/meals?weekDate=${encodeURIComponent(defaultDate ?? getISTDateKey())}`, {
        cache: "no-store",
      })
        .then(async (res) => {
          if (!res.ok) return;
          const payload = (await res.json()) as MealsWorkspaceData;
          if (Array.isArray(payload.recipes)) {
            setRecipeOptions(payload.recipes);
          }
        })
        .catch(() => undefined);
    }
  }, [open, defaultDate, defaultSlot, existingPlan, providedRecipes]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipeId && !customTitle.trim()) {
      setError("Select a saved recipe or type a meal title.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/meals/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate,
          slot,
          recipeId: recipeId || null,
          customTitle: recipeId ? null : customTitle.trim(),
          notes: notes.trim() ? notes.trim() : null,
          isLogged,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Failed to save meal plan.");
        return;
      }

      onSaved?.();
      notifyExecutionUpdated();
      router.refresh();
      onClose();
    } catch {
      setError("Network error while saving meal plan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClearSlot() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/meals/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate,
          slot,
          recipeId: null,
          customTitle: null,
          notes: null,
        }),
      });
      if (response.ok) {
        onSaved?.();
        notifyExecutionUpdated();
        router.refresh();
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Plan Meal"
      subtitle="Assign a saved recipe or custom meal to an IST slot."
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

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="meal-plan-date"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Date (IST)
            </label>
            <input
              id="meal-plan-date"
              name="planDate"
              type="date"
              required
              value={planDate}
              onChange={(event) => setPlanDate(event.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="meal-plan-slot"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Meal Slot
            </label>
            <select
              id="meal-plan-slot"
              name="slot"
              value={slot}
              onChange={(event) => setSlot(event.target.value as MealSlot)}
              className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
            >
              {MEAL_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {MEAL_SLOT_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="meal-plan-recipe"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Saved Recipe (optional)
          </label>
          <select
            id="meal-plan-recipe"
            name="recipeId"
            value={recipeId}
            onChange={(event) => setRecipeId(event.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)]"
          >
            <option value="">Custom meal / no recipe</option>
            {recipeOptions.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.title}
                {recipe.calories !== null ? ` (${recipe.calories} kcal)` : ""}
              </option>
            ))}
          </select>
        </div>

        {!recipeId ? (
          <div className="space-y-1.5">
            <label
              htmlFor="meal-plan-custom"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Custom Meal Title
            </label>
            <input
              id="meal-plan-custom"
              name="customTitle"
              type="text"
              autoFocus
              value={customTitle}
              onChange={(event) => setCustomTitle(event.target.value)}
              placeholder="e.g., Paneer Bhurji + 2 Rotis"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="meal-plan-notes"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Notes (optional)
          </label>
          <input
            id="meal-plan-notes"
            name="notes"
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Prep notes or portion size"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <label
          htmlFor="meal-plan-logged"
          className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <input
            id="meal-plan-logged"
            name="isLogged"
            type="checkbox"
            checked={isLogged}
            onChange={(event) => setIsLogged(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          Mark meal as logged / eaten
        </label>

        <div className="flex items-center justify-between gap-2 pt-1">
          {existingPlan ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleClearSlot()}
              className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
            >
              Clear Slot
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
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
              Save Meal
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
