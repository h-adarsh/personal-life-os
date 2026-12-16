"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { QuickTransactionModal } from "@/components/execution/Phase3QuickModals";
import {
  EXECUTION_UPDATED_EVENT,
  notifyExecutionUpdated,
} from "@/components/execution/QuickCreateModals";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  BILLING_CYCLES,
  BUDGET_CATEGORIES,
  FINANCE_CATEGORIES,
  type BillingCycle,
  type BudgetCategory,
  type FinanceCategory,
  type TransactionType,
} from "@/db/schema/finance";
import {
  EXPENSE_CATEGORY_LABELS,
  formatINRFromPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from "@/lib/currency";
import {
  addMonthsToMonthKey,
  formatISTDateKeyLabel,
  getISTDaysUntil,
} from "@/lib/date";
import type {
  BudgetDTO,
  FinanceMonthData,
  SavingsGoalDTO,
  SubscriptionDTO,
  TransactionDTO,
} from "@/lib/services/finance";

type FinanceTab = "overview" | "budgets" | "subscriptions" | "savings";
type LedgerTypeFilter = "ALL" | TransactionType;

const CATEGORY_BAR_COLORS: Record<FinanceCategory, string> = {
  FOOD: "bg-amber-500/80 dark:bg-amber-400/75",
  GROCERIES: "bg-emerald-500/80 dark:bg-emerald-400/75",
  TRANSPORT: "bg-sky-500/80 dark:bg-sky-400/75",
  SHOPPING: "bg-violet-500/80 dark:bg-violet-400/75",
  ENTERTAINMENT: "bg-rose-500/80 dark:bg-rose-400/75",
  SUBSCRIPTIONS: "bg-indigo-500/80 dark:bg-indigo-400/75",
  EDUCATION: "bg-cyan-500/80 dark:bg-cyan-400/75",
  HEALTHCARE: "bg-teal-500/80 dark:bg-teal-400/75",
  UTILITIES: "bg-orange-500/80 dark:bg-orange-400/75",
  SALARY: "bg-emerald-600/80 dark:bg-emerald-500/75",
  FREELANCE: "bg-teal-600/80 dark:bg-teal-500/75",
  INVESTMENT: "bg-blue-600/80 dark:bg-blue-500/75",
  MISC: "bg-zinc-500/75 dark:bg-zinc-400/70",
};

const BUDGET_LABELS: Record<BudgetCategory, string> = {
  OVERALL: "Overall Monthly Cap",
  ...EXPENSE_CATEGORY_LABELS,
};

function getRenewalStatus(nextBillingDate: string, todayKey: string) {
  const days = getISTDaysUntil(nextBillingDate, todayKey);
  if (days < 0) {
    return {
      label: `Overdue ${Math.abs(days)}d`,
      tone: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    };
  }
  if (days === 0) {
    return {
      label: "Due today",
      tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    };
  }
  if (days <= 5) {
    return {
      label: `In ${days}d`,
      tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    };
  }
  return {
    label: `In ${days}d`,
    tone: "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]",
  };
}

function getBudgetBarTone(utilizationPercent: number) {
  if (utilizationPercent >= 100) {
    return {
      bar: "bg-rose-500/85 dark:bg-rose-400/80",
      text: "text-rose-600 dark:text-rose-400",
      badge: "Over budget",
    };
  }
  if (utilizationPercent >= 80) {
    return {
      bar: "bg-amber-500/85 dark:bg-amber-400/80",
      text: "text-amber-600 dark:text-amber-400",
      badge: "Near cap",
    };
  }
  return {
    bar: "bg-[var(--text-primary)]",
    text: "text-[var(--text-muted)]",
    badge: "On track",
  };
}

interface BudgetModalProps {
  open: boolean;
  onClose: () => void;
  monthKey: string;
  initialBudget?: BudgetDTO | null;
  onSaved: () => Promise<void> | void;
}

function BudgetFormModal({
  open,
  onClose,
  monthKey,
  initialBudget,
  onSaved,
}: BudgetModalProps) {
  const [category, setCategory] = useState<BudgetCategory>(
    initialBudget?.category ?? "OVERALL",
  );
  const [limitRupees, setLimitRupees] = useState(
    initialBudget ? paiseToRupeesInput(initialBudget.limitPaise) : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(initialBudget?.category ?? "OVERALL");
    setLimitRupees(
      initialBudget ? paiseToRupeesInput(initialBudget.limitPaise) : "",
    );
    setError(null);
  }, [open, initialBudget]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const limitPaise = rupeesToPaise(limitRupees);
    if (limitPaise <= 0) {
      setError("Enter a monthly limit greater than ₹0.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey,
          category,
          limitPaise,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Failed to save budget.");
        return;
      }
      notifyExecutionUpdated();
      await onSaved();
      onClose();
    } catch {
      setError("Network error while saving budget.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={initialBudget ? "Edit Monthly Budget" : "Set Monthly Budget"}
      subtitle={`Budget cap for ${monthKey} (IST).`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Category
          </span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as BudgetCategory)
            }
            disabled={Boolean(initialBudget)}
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)] disabled:opacity-70"
          >
            {BUDGET_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {BUDGET_LABELS[item]}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Monthly Limit (₹ INR)
          </span>
          <input
            type="number"
            min="1"
            step="0.01"
            value={limitRupees}
            onChange={(event) => setLimitRupees(event.target.value)}
            placeholder="15000"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            autoFocus
            required
          />
        </label>

        {error ? (
          <p className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--text-primary)] px-3.5 py-1.5 text-sm font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Save Budget
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface SubscriptionModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  editingSubscription?: SubscriptionDTO | null;
  onSaved: () => Promise<void> | void;
}

function SubscriptionFormModal({
  open,
  onClose,
  defaultDate,
  editingSubscription,
  onSaved,
}: SubscriptionModalProps) {
  const [name, setName] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [category, setCategory] = useState<FinanceCategory>("SUBSCRIPTIONS");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [nextBillingDate, setNextBillingDate] = useState(defaultDate);
  const [autoLogExpense, setAutoLogExpense] = useState(true);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSubscription) {
      setName(editingSubscription.name);
      setAmountRupees(paiseToRupeesInput(editingSubscription.amountPaise));
      setCategory(editingSubscription.category);
      setBillingCycle(editingSubscription.billingCycle);
      setNextBillingDate(editingSubscription.nextBillingDate);
      setAutoLogExpense(editingSubscription.autoLogExpense);
      setNotes(editingSubscription.notes ?? "");
    } else {
      setName("");
      setAmountRupees("");
      setCategory("SUBSCRIPTIONS");
      setBillingCycle("MONTHLY");
      setNextBillingDate(defaultDate);
      setAutoLogExpense(true);
      setNotes("");
    }
    setError(null);
  }, [open, editingSubscription, defaultDate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountPaise = rupeesToPaise(amountRupees);
    if (!name.trim()) {
      setError("Subscription name is required.");
      return;
    }
    if (amountPaise <= 0) {
      setError("Amount must be greater than ₹0.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = editingSubscription
        ? `/api/finance/subscriptions/${editingSubscription.id}`
        : "/api/finance/subscriptions";
      const response = await fetch(endpoint, {
        method: editingSubscription ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          amountPaise,
          category,
          billingCycle,
          nextBillingDate,
          autoLogExpense,
          notes: notes.trim() ? notes.trim() : null,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Failed to save subscription.");
        return;
      }
      notifyExecutionUpdated();
      await onSaved();
      onClose();
    } catch {
      setError("Network error while saving subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingSubscription ? "Edit Subscription" : "New Subscription"}
      subtitle="Track recurring bills and automate cycle expense logging."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Name
            </span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g., Supabase Pro, Gym"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              autoFocus
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Amount (₹ INR)
            </span>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amountRupees}
              onChange={(event) => setAmountRupees(event.target.value)}
              placeholder="499"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              required
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Cycle
            </span>
            <select
              value={billingCycle}
              onChange={(event) =>
                setBillingCycle(event.target.value as BillingCycle)
              }
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            >
              {BILLING_CYCLES.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {cycle === "MONTHLY"
                    ? "Monthly"
                    : cycle === "QUARTERLY"
                      ? "Quarterly"
                      : "Yearly"}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Category
            </span>
            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as FinanceCategory)
              }
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            >
              {FINANCE_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {EXPENSE_CATEGORY_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Next Billing (IST)
            </span>
            <input
              type="date"
              value={nextBillingDate}
              onChange={(event) => setNextBillingDate(event.target.value)}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              required
            />
          </label>
        </div>

        <label className="flex items-center gap-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={autoLogExpense}
            onChange={(event) => setAutoLogExpense(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--text-primary)]"
          />
          Auto-log expense into ledger when billing date arrives
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Notes (optional)
          </span>
          <input
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Plan tier, card used, or cancel reminder"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
          />
        </label>

        {error ? (
          <p className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--text-primary)] px-3.5 py-1.5 text-sm font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            {editingSubscription ? "Save Changes" : "Add Subscription"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface SavingsGoalModalProps {
  open: boolean;
  onClose: () => void;
  goalOptions: FinanceMonthData["goalOptions"];
  onSaved: () => Promise<void> | void;
}

function SavingsGoalFormModal({
  open,
  onClose,
  goalOptions,
  onSaved,
}: SavingsGoalModalProps) {
  const [title, setTitle] = useState("");
  const [targetRupees, setTargetRupees] = useState("");
  const [savedRupees, setSavedRupees] = useState("0");
  const [targetDate, setTargetDate] = useState("");
  const [goalId, setGoalId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setTargetRupees("");
    setSavedRupees("0");
    setTargetDate("");
    setGoalId("");
    setError(null);
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetPaise = rupeesToPaise(targetRupees);
    const savedPaise = rupeesToPaise(savedRupees || "0");
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (targetPaise < 100) {
      setError("Target must be at least ₹1.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/finance/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          targetPaise,
          savedPaise,
          targetDate: targetDate || null,
          goalId: goalId || null,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Failed to create savings goal.");
        return;
      }
      notifyExecutionUpdated();
      await onSaved();
      onClose();
    } catch {
      setError("Network error while creating savings goal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="New Savings Goal"
      subtitle="Optionally link a Goal from Horizons to sync progress automatically."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Savings Target Name
          </span>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g., Emergency Fund, MacBook Upgrade"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            autoFocus
            required
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Target Amount (₹ INR)
            </span>
            <input
              type="number"
              min="1"
              step="0.01"
              value={targetRupees}
              onChange={(event) => setTargetRupees(event.target.value)}
              placeholder="100000"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Starting Saved (₹ INR)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={savedRupees}
              onChange={(event) => setSavedRupees(event.target.value)}
              placeholder="0"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Target Date (optional)
            </span>
            <input
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Link to Goal (optional)
            </span>
            <select
              value={goalId}
              onChange={(event) => setGoalId(event.target.value)}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            >
              <option value="">No linked goal</option>
              {goalOptions.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? (
          <p className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--text-primary)] px-3.5 py-1.5 text-sm font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Create Savings Goal
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface FinanceWorkspaceProps {
  initialData: FinanceMonthData;
}

export function FinanceWorkspace({ initialData }: FinanceWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<FinanceMonthData>(initialData);
  const [monthKey, setMonthKey] = useState(initialData.monthKey);
  const [activeTab, setActiveTab] = useState<FinanceTab>("overview");
  const [loadingMonth, setLoadingMonth] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState<LedgerTypeFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | FinanceCategory>(
    "ALL",
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & action states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] =
    useState<TransactionType>("EXPENSE");
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetDTO | null>(null);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<SubscriptionDTO | null>(null);

  const [savingsModalOpen, setSavingsModalOpen] = useState(false);
  const [customContributionMap, setCustomContributionMap] = useState<
    Record<string, string>
  >({});

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<
    | { kind: "transaction"; item: TransactionDTO }
    | { kind: "budget"; item: BudgetDTO }
    | { kind: "subscription"; item: SubscriptionDTO }
    | { kind: "savings"; item: SavingsGoalDTO }
    | null
  >(null);

  const loadMonth = useCallback(async (targetMonthKey: string) => {
    setLoadingMonth(true);
    try {
      const response = await fetch(
        `/api/finance?month=${encodeURIComponent(targetMonthKey)}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as FinanceMonthData;
      if (payload && payload.monthKey) {
        setData(payload);
      }
    } finally {
      setLoadingMonth(false);
    }
  }, []);

  useEffect(() => {
    const handleSync = () => {
      void loadMonth(monthKey);
    };
    window.addEventListener(EXECUTION_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(EXECUTION_UPDATED_EVENT, handleSync);
  }, [loadMonth, monthKey]);

  function handleChangeMonth(delta: number) {
    const nextMonth = addMonthsToMonthKey(monthKey, delta);
    setMonthKey(nextMonth);
    void loadMonth(nextMonth);
  }

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "ALL" && tx.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        tx.title.toLowerCase().includes(query) ||
        (tx.notes?.toLowerCase().includes(query) ?? false) ||
        EXPENSE_CATEGORY_LABELS[tx.category].toLowerCase().includes(query)
      );
    });
  }, [data.transactions, typeFilter, categoryFilter, searchQuery]);

  const maxDailySpendPaise = useMemo(() => {
    let max = 0;
    for (const day of data.dailySpendSeries) {
      if (day.expensePaise > max) max = day.expensePaise;
    }
    return max;
  }, [data.dailySpendSeries]);

  const overallBudgetTone = getBudgetBarTone(data.kpis.overallBudgetPercent);

  async function handleConfirmDelete() {
    if (!confirmState) return;
    setBusyKey(`${confirmState.kind}:${confirmState.item.id}`);
    try {
      let endpoint = "";
      if (confirmState.kind === "transaction") {
        endpoint = `/api/finance/transactions/${confirmState.item.id}`;
      } else if (confirmState.kind === "budget") {
        endpoint = `/api/finance/budgets?id=${encodeURIComponent(confirmState.item.id)}`;
      } else if (confirmState.kind === "subscription") {
        endpoint = `/api/finance/subscriptions/${confirmState.item.id}`;
      } else {
        endpoint = `/api/finance/savings/${confirmState.item.id}`;
      }

      const response = await fetch(endpoint, { method: "DELETE" });
      if (response.ok) {
        setConfirmState(null);
        notifyExecutionUpdated();
        await loadMonth(monthKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRenewSubscription(sub: SubscriptionDTO) {
    setBusyKey(`renew:${sub.id}`);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/finance/subscriptions/${sub.id}/renew`,
        { method: "POST" },
      );
      if (response.ok) {
        setFeedback(
          `Logged ${sub.name} (${formatINRFromPaise(sub.amountPaise)}) & advanced cycle.`,
        );
        notifyExecutionUpdated();
        await loadMonth(monthKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleSubscriptionActive(sub: SubscriptionDTO) {
    setBusyKey(`sub-toggle:${sub.id}`);
    try {
      const response = await fetch(`/api/finance/subscriptions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !sub.isActive }),
      });
      if (response.ok) {
        notifyExecutionUpdated();
        await loadMonth(monthKey);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleContributeSavings(
    goal: SavingsGoalDTO,
    contributePaise: number,
  ) {
    if (contributePaise === 0) return;
    setBusyKey(`save:${goal.id}`);
    setFeedback(null);
    try {
      const response = await fetch(`/api/finance/savings/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contributePaise }),
      });
      if (response.ok) {
        setCustomContributionMap((prev) => ({ ...prev, [goal.id]: "" }));
        setFeedback(
          `Added ${formatINRFromPaise(contributePaise)} to "${goal.title}".`,
        );
        notifyExecutionUpdated();
        await loadMonth(monthKey);
        router.refresh();
      }
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Month Selector */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Life &amp; Health / Phase 3
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            <Wallet className="h-5 w-5 text-[var(--text-muted)]" />
            Finance &amp; Capital
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            INR ledger, category caps, recurring subscriptions, and savings targets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => handleChangeMonth(-1)}
              className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[126px] px-2 text-center text-xs font-medium text-[var(--text-primary)]">
              {loadingMonth ? "Loading..." : data.monthLabel}
            </span>
            <button
              type="button"
              onClick={() => handleChangeMonth(1)}
              className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxDefaultType("INCOME");
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-app)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Income
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxDefaultType("EXPENSE");
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Expense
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

      {/* 4 Summary KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Total Income
            </p>
            <ArrowDownRight className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {formatINRFromPaise(data.kpis.totalIncomePaise)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.monthLabel} inflow
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Total Expenses
            </p>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {formatINRFromPaise(data.kpis.totalExpensePaise)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.transactions.filter((tx) => tx.type === "EXPENSE").length}{" "}
            expense entries
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Net Savings
            </p>
            <TrendingUp className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              data.kpis.netSavingsPaise >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatINRFromPaise(data.kpis.netSavingsPaise)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Savings rate: {data.kpis.savingsRatePercent}%
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Budget Remaining
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingBudget(
                  data.budgets.find((b) => b.category === "OVERALL") ?? null,
                );
                setBudgetModalOpen(true);
              }}
              className="text-[11px] font-medium text-[var(--text-muted)] underline hover:text-[var(--text-primary)]"
            >
              {data.kpis.overallBudgetLimitPaise === null ? "Set cap" : "Edit"}
            </button>
          </div>
          {data.kpis.overallBudgetLimitPaise !== null &&
          data.kpis.overallBudgetRemainingPaise !== null ? (
            <>
              <p
                className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                  data.kpis.overallBudgetRemainingPaise < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {formatINRFromPaise(data.kpis.overallBudgetRemainingPaise)}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
                <div
                  className={`h-full rounded-full transition-all ${overallBudgetTone.bar}`}
                  style={{
                    width: `${Math.min(100, data.kpis.overallBudgetPercent)}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {data.kpis.overallBudgetPercent}% of{" "}
                {formatINRFromPaise(data.kpis.overallBudgetLimitPaise)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-muted)]">
                No cap
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Set an overall cap to track monthly burn.
              </p>
            </>
          )}
        </div>
      </section>

      {/* Tabs */}
      <nav className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "overview", label: "Ledger & Breakdown" },
            { id: "budgets", label: `Budgets (${data.budgets.length})` },
            {
              id: "subscriptions",
              label: `Subscriptions (${data.subscriptions.length})`,
            },
            {
              id: "savings",
              label: `Savings Goals (${data.savingsGoals.length})`,
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Tab 1: Overview & Ledger */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          {/* Lightweight Charts */}
          <div className="grid gap-4 lg:grid-cols-12">
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Spending by Category
                </h2>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {formatINRFromPaise(data.kpis.totalExpensePaise)}
                </span>
              </div>

              {data.categoryBreakdown.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No expenses logged for {data.monthLabel} yet.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.categoryBreakdown.slice(0, 6).map((item) => (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">
                          {EXPENSE_CATEGORY_LABELS[item.category]}
                        </span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {formatINRFromPaise(item.amountPaise)} ({item.sharePercent}
                          %)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
                        <div
                          className={`h-full rounded-full ${CATEGORY_BAR_COLORS[item.category]}`}
                          style={{
                            width: `${Math.max(4, item.sharePercent)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Daily Spending Trend
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  IST daily outflow
                </span>
              </div>

              {maxDailySpendPaise === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Daily spending bars will appear as expenses are recorded.
                </p>
              ) : (
                <div className="mt-4">
                  <div className="flex h-36 items-end gap-1 border-b border-[var(--border-subtle)] pb-1">
                    {data.dailySpendSeries.map((day) => {
                      const heightPct =
                        maxDailySpendPaise > 0
                          ? Math.round(
                              (day.expensePaise / maxDailySpendPaise) * 100,
                            )
                          : 0;
                      const isToday = day.dateKey === data.todayKey;
                      return (
                        <div
                          key={day.dateKey}
                          className="group relative flex h-full flex-1 flex-col items-center justify-end"
                          title={`${formatISTDateKeyLabel(day.dateKey)}: ${formatINRFromPaise(day.expensePaise)}`}
                        >
                          <div
                            className={`w-full rounded-t transition-all ${
                              day.expensePaise > 0
                                ? isToday
                                  ? "bg-[var(--text-primary)]"
                                  : "bg-[var(--text-muted)]/60 group-hover:bg-[var(--text-primary)]"
                                : "bg-transparent"
                            }`}
                            style={{
                              height:
                                day.expensePaise > 0
                                  ? `${Math.max(6, heightPct)}%`
                                  : "2px",
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                    <span>1</span>
                    <span>10</span>
                    <span>20</span>
                    <span>{data.dailySpendSeries.length}</span>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Transactions Ledger */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["ALL", "EXPENSE", "INCOME"] as const).map((typeOpt) => (
                  <button
                    key={typeOpt}
                    type="button"
                    onClick={() => setTypeFilter(typeOpt)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      typeFilter === typeOpt
                        ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {typeOpt === "ALL"
                      ? "All"
                      : typeOpt === "EXPENSE"
                        ? "Expenses"
                        : "Income"}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={categoryFilter}
                  onChange={(event) =>
                    setCategoryFilter(
                      event.target.value as "ALL" | FinanceCategory,
                    )
                  }
                  aria-label="Filter by category"
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="ALL">All categories</option>
                  {FINANCE_CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {EXPENSE_CATEGORY_LABELS[item]}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search ledger..."
                    className="w-44 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No transactions match your filters
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Log an expense or income entry to start tracking {data.monthLabel}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-[var(--bg-app)]/60 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {tx.title}
                        </span>
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          {EXPENSE_CATEGORY_LABELS[tx.category]}
                        </span>
                        {tx.sourceModule !== "MANUAL" ? (
                          <span className="rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-400">
                            {tx.sourceModule === "SUBSCRIPTION"
                              ? "Subscription"
                              : "Grocery"}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatISTDateKeyLabel(tx.transactionDate, true)}
                        {tx.notes ? ` · ${tx.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          tx.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatINRFromPaise(tx.amountPaise)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setTxDefaultType(tx.type);
                            setTxModalOpen(true);
                          }}
                          className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({ kind: "transaction", item: tx })
                          }
                          className="rounded p-1.5 text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                          aria-label={`Delete ${tx.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Tab 2: Budgets */}
      {activeTab === "budgets" ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Monthly Budgets ({data.monthLabel})
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Bars shift to amber at 80%+ and rose at 100%+.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingBudget(null);
                setBudgetModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Set Budget
            </button>
          </div>

          {data.budgets.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No category budgets configured for {data.monthLabel}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Add an overall monthly cap or category limits to monitor burn rate.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.budgets.map((budget) => {
                const tone = getBudgetBarTone(budget.utilizationPercent);
                const remainingPaise = budget.limitPaise - budget.spentPaise;
                return (
                  <div
                    key={budget.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {BUDGET_LABELS[budget.category]}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                          {formatINRFromPaise(budget.spentPaise)} of{" "}
                          {formatINRFromPaise(budget.limitPaise)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className={`rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium ${tone.text}`}
                        >
                          {budget.utilizationPercent}% · {tone.badge}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudget(budget);
                            setBudgetModalOpen(true);
                          }}
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                          aria-label={`Edit ${BUDGET_LABELS[budget.category]} budget`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({ kind: "budget", item: budget })
                          }
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                          aria-label={`Delete ${BUDGET_LABELS[budget.category]} budget`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
                      <div
                        className={`h-full rounded-full transition-all ${tone.bar}`}
                        style={{
                          width: `${Math.min(100, budget.utilizationPercent)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
                      {remainingPaise >= 0
                        ? `${formatINRFromPaise(remainingPaise)} remaining`
                        : `${formatINRFromPaise(Math.abs(remainingPaise))} over limit`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Tab 3: Subscriptions */}
      {activeTab === "subscriptions" ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recurring Subscriptions
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Due auto-log subscriptions post expenses automatically; or renew manually anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingSub(null);
                setSubModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              New Subscription
            </button>
          </div>

          {data.subscriptions.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <CreditCard className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                No subscriptions tracked yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Add SaaS tools, utilities, or memberships to forecast recurring costs.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {data.subscriptions.map((sub) => {
                const status = getRenewalStatus(
                  sub.nextBillingDate,
                  data.todayKey,
                );
                return (
                  <div
                    key={sub.id}
                    className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 ${
                      sub.isActive ? "" : "opacity-65"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {sub.name}
                          </h3>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${status.tone}`}
                          >
                            {status.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          {EXPENSE_CATEGORY_LABELS[sub.category]} ·{" "}
                          {sub.billingCycle} · Next:{" "}
                          {formatISTDateKeyLabel(sub.nextBillingDate, true)}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatINRFromPaise(sub.amountPaise)}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `renew:${sub.id}`}
                          onClick={() => void handleRenewSubscription(sub)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-primary)] disabled:opacity-60"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Log &amp; Advance Cycle
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `sub-toggle:${sub.id}`}
                          onClick={() =>
                            void handleToggleSubscriptionActive(sub)
                          }
                          className="rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                        >
                          {sub.isActive ? "Pause" : "Resume"}
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSub(sub);
                            setSubModalOpen(true);
                          }}
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-app)] hover:text-[var(--text-primary)]"
                          aria-label={`Edit ${sub.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              kind: "subscription",
                              item: sub,
                            })
                          }
                          className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                          aria-label={`Delete ${sub.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Tab 4: Savings Goals */}
      {activeTab === "savings" ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Savings Goals
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Allocate funds and automatically sync progress with linked Horizons goals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSavingsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              New Savings Goal
            </button>
          </div>

          {data.savingsGoals.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <PiggyBank className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                No savings targets created yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Create a dedicated savings bucket and link it to your yearly or quarterly goals.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.savingsGoals.map((goal) => {
                const customValue = customContributionMap[goal.id] ?? "";
                return (
                  <div
                    key={goal.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {goal.title}
                          </h3>
                          {goal.goalTitle ? (
                            <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                              <Sparkles className="h-2.5 w-2.5" />
                              {goal.goalTitle}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                          {formatINRFromPaise(goal.savedPaise)} of{" "}
                          {formatINRFromPaise(goal.targetPaise)} (
                          {goal.progressPercent}%)
                        </p>
                        {goal.targetDate ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <CalendarClock className="h-3 w-3" />
                            Target {formatISTDateKeyLabel(goal.targetDate, true)}
                          </p>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({ kind: "savings", item: goal })
                        }
                        className="rounded p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                        aria-label={`Delete ${goal.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-app)]">
                      <div
                        className="h-full rounded-full bg-emerald-500/80 transition-all dark:bg-emerald-400/75"
                        style={{ width: `${goal.progressPercent}%` }}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <button
                        type="button"
                        disabled={busyKey === `save:${goal.id}`}
                        onClick={() =>
                          void handleContributeSavings(goal, 50_000)
                        }
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
                      >
                        + ₹500
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `save:${goal.id}`}
                        onClick={() =>
                          void handleContributeSavings(goal, 100_000)
                        }
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] disabled:opacity-60"
                      >
                        + ₹1,000
                      </button>

                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const amountPaise = rupeesToPaise(customValue);
                          if (amountPaise > 0) {
                            void handleContributeSavings(goal, amountPaise);
                          }
                        }}
                        className="ml-auto flex items-center gap-1.5"
                      >
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={customValue}
                          onChange={(event) =>
                            setCustomContributionMap((prev) => ({
                              ...prev,
                              [goal.id]: event.target.value,
                            }))
                          }
                          placeholder="Custom ₹"
                          className="w-24 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                        />
                        <button
                          type="submit"
                          disabled={
                            busyKey === `save:${goal.id}` ||
                            rupeesToPaise(customValue || "0") <= 0
                          }
                          className="rounded-md bg-[var(--text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--bg-surface)] disabled:opacity-50"
                        >
                          Add
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Modals */}
      <QuickTransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        defaultType={txDefaultType}
        defaultDate={data.todayKey}
        editingTransaction={editingTx}
        onSaved={() => void loadMonth(monthKey)}
      />

      <BudgetFormModal
        open={budgetModalOpen}
        onClose={() => {
          setBudgetModalOpen(false);
          setEditingBudget(null);
        }}
        monthKey={monthKey}
        initialBudget={editingBudget}
        onSaved={() => loadMonth(monthKey)}
      />

      <SubscriptionFormModal
        open={subModalOpen}
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
        }}
        defaultDate={data.todayKey}
        editingSubscription={editingSub}
        onSaved={() => loadMonth(monthKey)}
      />

      <SavingsGoalFormModal
        open={savingsModalOpen}
        onClose={() => setSavingsModalOpen(false)}
        goalOptions={data.goalOptions}
        onSaved={() => loadMonth(monthKey)}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => void handleConfirmDelete()}
        loading={Boolean(busyKey)}
        title={
          confirmState?.kind === "transaction"
            ? "Delete transaction?"
            : confirmState?.kind === "budget"
              ? "Delete budget cap?"
              : confirmState?.kind === "subscription"
                ? "Delete subscription?"
                : "Delete savings goal?"
        }
        description={
          confirmState?.kind === "transaction"
            ? `This will permanently remove "${confirmState.item.title}".`
            : confirmState?.kind === "budget"
              ? `This will remove the ${BUDGET_LABELS[confirmState.item.category]} budget for ${monthKey}.`
              : confirmState?.kind === "subscription"
                ? `This will permanently delete "${confirmState.item.name}".`
                : confirmState?.kind === "savings"
                  ? `This will permanently delete "${confirmState.item.title}".`
                  : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
