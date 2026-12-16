import { and, asc, desc, eq, gte, lt, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  budgets,
  EXPENSE_CATEGORIES,
  savingsGoals,
  subscriptions,
  transactions,
  type BillingCycle,
  type BudgetCategory,
  type BudgetRecord,
  type FinanceCategory,
  type SavingsGoalRecord,
  type SubscriptionRecord,
  type TransactionRecord,
  type TransactionSource,
  type TransactionType,
} from "@/db/schema/finance";
import { goals } from "@/db/schema/goals";
import {
  addMonthsToISTDateKey,
  getISTDateKey,
  getMonthDateRangeIST,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import { listGoalOptionsForUser, type GoalOptionDTO } from "@/lib/services/goals";

export interface TransactionDTO {
  id: string;
  type: TransactionType;
  amountPaise: number;
  category: FinanceCategory;
  title: string;
  notes: string | null;
  transactionDate: string;
  sourceModule: TransactionSource;
  sourceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetDTO {
  id: string;
  monthKey: string;
  category: BudgetCategory;
  limitPaise: number;
  spentPaise: number;
  utilizationPercent: number;
}

export interface SubscriptionDTO {
  id: string;
  name: string;
  amountPaise: number;
  category: FinanceCategory;
  billingCycle: BillingCycle;
  nextBillingDate: string;
  isActive: boolean;
  autoLogExpense: boolean;
  notes: string | null;
}

export interface SavingsGoalDTO {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  title: string;
  targetPaise: number;
  savedPaise: number;
  progressPercent: number;
  targetDate: string | null;
}

export interface CategorySpendItem {
  category: FinanceCategory;
  amountPaise: number;
  sharePercent: number;
}

export interface DailySpendItem {
  dateKey: string;
  dayNumber: number;
  expensePaise: number;
  incomePaise: number;
}

export interface FinanceMonthData {
  monthKey: string;
  monthLabel: string;
  todayKey: string;
  kpis: {
    totalIncomePaise: number;
    totalExpensePaise: number;
    netSavingsPaise: number;
    savingsRatePercent: number;
    overallBudgetLimitPaise: number | null;
    overallBudgetRemainingPaise: number | null;
    overallBudgetPercent: number;
  };
  transactions: TransactionDTO[];
  budgets: BudgetDTO[];
  subscriptions: SubscriptionDTO[];
  savingsGoals: SavingsGoalDTO[];
  categoryBreakdown: CategorySpendItem[];
  dailySpendSeries: DailySpendItem[];
  goalOptions: GoalOptionDTO[];
}

function serializeTransaction(row: TransactionRecord): TransactionDTO {
  return {
    id: row.id,
    type: row.type,
    amountPaise: row.amountPaise,
    category: row.category,
    title: row.title,
    notes: row.notes ?? null,
    transactionDate: row.transactionDate,
    sourceModule: row.sourceModule,
    sourceId: row.sourceId ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeSubscription(row: SubscriptionRecord): SubscriptionDTO {
  return {
    id: row.id,
    name: row.name,
    amountPaise: row.amountPaise,
    category: row.category,
    billingCycle: row.billingCycle,
    nextBillingDate: row.nextBillingDate,
    isActive: row.isActive,
    autoLogExpense: row.autoLogExpense,
    notes: row.notes ?? null,
  };
}

function serializeSavingsGoal(
  row: SavingsGoalRecord,
  goalTitle: string | null,
): SavingsGoalDTO {
  const progressPercent =
    row.targetPaise > 0
      ? Math.max(0, Math.min(100, Math.round((row.savedPaise / row.targetPaise) * 100)))
      : 0;
  return {
    id: row.id,
    goalId: row.goalId ?? null,
    goalTitle,
    title: row.title,
    targetPaise: row.targetPaise,
    savedPaise: row.savedPaise,
    progressPercent,
    targetDate: row.targetDate ?? null,
  };
}

function advanceBillingDate(dateKey: string, cycle: BillingCycle): string {
  switch (cycle) {
    case "MONTHLY":
      return addMonthsToISTDateKey(dateKey, 1);
    case "QUARTERLY":
      return addMonthsToISTDateKey(dateKey, 3);
    case "YEARLY":
      return addMonthsToISTDateKey(dateKey, 12);
  }
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

async function syncParentGoalFromSavings(
  executor: DbExecutor,
  userId: string,
  goalId: string,
  savedPaise: number,
  targetPaise: number,
): Promise<boolean> {
  const [goal] = await executor
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));
  if (!goal || goal.status === "ARCHIVED") return false;

  const pct =
    targetPaise > 0
      ? Math.max(0, Math.min(100, Math.round((savedPaise / targetPaise) * 100)))
      : 0;

  const nextCurrentValue =
    goal.unit === "%"
      ? Math.min(goal.targetValue, Math.round((pct / 100) * goal.targetValue))
      : Math.min(goal.targetValue, Math.round((pct / 100) * goal.targetValue));

  const nextStatus =
    nextCurrentValue >= goal.targetValue && goal.targetValue > 0
      ? "COMPLETED"
      : "ACTIVE";

  const newlyCompleted = goal.status !== "COMPLETED" && nextStatus === "COMPLETED";

  await executor
    .update(goals)
    .set({
      currentValue: nextCurrentValue,
      status: nextStatus,
    })
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));

  return newlyCompleted;
}

/**
 * Checks for active auto-log subscriptions whose nextBillingDate is strictly
 * past due (< todayIST), logs their expense transactions, and advances nextBillingDate.
 * Subscriptions due today remain actionable with a "Due today" badge until manually
 * logged via "Log & Advance Cycle" or auto-logged after the billing date passes.
 */
export async function processDueSubscriptions(userId: string): Promise<void> {
  const todayKey = getISTDateKey();

  const dueSubs = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.isActive, true),
        eq(subscriptions.autoLogExpense, true),
        lt(subscriptions.nextBillingDate, todayKey),
      ),
    );

  if (dueSubs.length === 0) return;

  const emittedExpenses: TransactionRecord[] = [];

  await db.transaction(async (tx) => {
    for (const sub of dueSubs) {
      let billingDate = sub.nextBillingDate;
      let guard = 0;

      while (billingDate < todayKey && guard < 24) {
        guard += 1;
        const [createdTx] = await tx
          .insert(transactions)
          .values({
            userId,
            type: "EXPENSE",
            amountPaise: sub.amountPaise,
            category: sub.category,
            title: `${sub.name} (Renewal)`,
            notes: sub.notes,
            transactionDate: billingDate,
            sourceModule: "SUBSCRIPTION",
            sourceId: sub.id,
          })
          .returning();

        if (createdTx) {
          emittedExpenses.push(createdTx);
        }

        billingDate = advanceBillingDate(billingDate, sub.billingCycle);
      }

      await tx
        .update(subscriptions)
        .set({ nextBillingDate: billingDate })
        .where(and(eq(subscriptions.id, sub.id), eq(subscriptions.userId, userId)));
    }
  });

  for (const txRow of emittedExpenses) {
    await eventBus.emit("EXPENSE_LOGGED", {
      transactionId: txRow.id,
      amount: txRow.amountPaise / 100,
      category: txRow.category,
      occurredAtUtc: nowUTC().toISOString(),
    });
  }
}

export async function getFinanceMonthData(
  userId: string,
  monthKey: string,
): Promise<FinanceMonthData> {
  await processDueSubscriptions(userId);

  const todayKey = getISTDateKey();
  const range = getMonthDateRangeIST(monthKey);

  const [txRows, budgetRows, subRows, savingsRows, goalOptions] =
    await Promise.all([
      db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            gte(transactions.transactionDate, range.startKey),
            lte(transactions.transactionDate, range.endKey),
          ),
        )
        .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt)),
      db
        .select()
        .from(budgets)
        .where(and(eq(budgets.userId, userId), eq(budgets.monthKey, monthKey)))
        .orderBy(asc(budgets.category)),
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .orderBy(desc(subscriptions.isActive), asc(subscriptions.nextBillingDate)),
      db
        .select({
          saving: savingsGoals,
          goalTitle: goals.title,
        })
        .from(savingsGoals)
        .leftJoin(goals, eq(savingsGoals.goalId, goals.id))
        .where(eq(savingsGoals.userId, userId))
        .orderBy(desc(savingsGoals.createdAt)),
      listGoalOptionsForUser(userId),
    ]);

  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  const categorySpendMap = new Map<FinanceCategory, number>();
  const dailyMap = new Map<
    string,
    { expensePaise: number; incomePaise: number }
  >();

  for (const row of txRows) {
    const dayBucket = dailyMap.get(row.transactionDate) ?? {
      expensePaise: 0,
      incomePaise: 0,
    };

    if (row.type === "INCOME") {
      totalIncomePaise += row.amountPaise;
      dayBucket.incomePaise += row.amountPaise;
    } else {
      totalExpensePaise += row.amountPaise;
      dayBucket.expensePaise += row.amountPaise;
      categorySpendMap.set(
        row.category,
        (categorySpendMap.get(row.category) ?? 0) + row.amountPaise,
      );
    }

    dailyMap.set(row.transactionDate, dayBucket);
  }

  const netSavingsPaise = totalIncomePaise - totalExpensePaise;
  const savingsRatePercent =
    totalIncomePaise > 0
      ? Math.round((netSavingsPaise / totalIncomePaise) * 100)
      : 0;

  const overallBudgetRow = budgetRows.find((b) => b.category === "OVERALL");
  const overallBudgetLimitPaise = overallBudgetRow?.limitPaise ?? null;
  const overallBudgetRemainingPaise =
    overallBudgetLimitPaise !== null
      ? overallBudgetLimitPaise - totalExpensePaise
      : null;
  const overallBudgetPercent =
    overallBudgetLimitPaise && overallBudgetLimitPaise > 0
      ? Math.round((totalExpensePaise / overallBudgetLimitPaise) * 100)
      : 0;

  const budgetDTOs: BudgetDTO[] = budgetRows.map((b: BudgetRecord) => {
    const spentPaise =
      b.category === "OVERALL"
        ? totalExpensePaise
        : (categorySpendMap.get(b.category) ?? 0);
    const utilizationPercent =
      b.limitPaise > 0 ? Math.round((spentPaise / b.limitPaise) * 100) : 0;
    return {
      id: b.id,
      monthKey: b.monthKey,
      category: b.category,
      limitPaise: b.limitPaise,
      spentPaise,
      utilizationPercent,
    };
  });

  const categoryBreakdown: CategorySpendItem[] = Array.from(
    categorySpendMap.entries(),
  )
    .map(([category, amountPaise]) => ({
      category,
      amountPaise,
      sharePercent:
        totalExpensePaise > 0
          ? Math.round((amountPaise / totalExpensePaise) * 100)
          : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const dailySpendSeries: DailySpendItem[] = Array.from(
    { length: range.daysInMonth },
    (_, idx) => {
      const dayNumber = idx + 1;
      const dateKey = `${monthKey}-${String(dayNumber).padStart(2, "0")}`;
      const bucket = dailyMap.get(dateKey);
      return {
        dateKey,
        dayNumber,
        expensePaise: bucket?.expensePaise ?? 0,
        incomePaise: bucket?.incomePaise ?? 0,
      };
    },
  );

  return {
    monthKey,
    monthLabel: range.label,
    todayKey,
    kpis: {
      totalIncomePaise,
      totalExpensePaise,
      netSavingsPaise,
      savingsRatePercent,
      overallBudgetLimitPaise,
      overallBudgetRemainingPaise,
      overallBudgetPercent,
    },
    transactions: txRows.map(serializeTransaction),
    budgets: budgetDTOs,
    subscriptions: subRows.map(serializeSubscription),
    savingsGoals: savingsRows.map(({ saving, goalTitle }) =>
      serializeSavingsGoal(saving, goalTitle ?? null),
    ),
    categoryBreakdown,
    dailySpendSeries,
    goalOptions,
  };
}

export async function createTransactionForUser(
  userId: string,
  input: {
    type: TransactionType;
    amountPaise: number;
    category: FinanceCategory;
    title: string;
    notes?: string | null;
    transactionDate: string;
    sourceModule?: TransactionSource;
    sourceId?: string | null;
  },
): Promise<TransactionDTO> {
  const [created] = await db
    .insert(transactions)
    .values({
      userId,
      type: input.type,
      amountPaise: input.amountPaise,
      category: input.category,
      title: input.title,
      notes: input.notes ?? null,
      transactionDate: input.transactionDate,
      sourceModule: input.sourceModule ?? "MANUAL",
      sourceId: input.sourceId ?? null,
    })
    .returning();

  if (!created) {
    throw new DomainError("Failed to record transaction.", 500);
  }

  if (created.type === "EXPENSE") {
    await eventBus.emit("EXPENSE_LOGGED", {
      transactionId: created.id,
      amount: created.amountPaise / 100,
      category: created.category,
      occurredAtUtc: nowUTC().toISOString(),
    });
  }

  return serializeTransaction(created);
}

export async function updateTransactionForUser(
  userId: string,
  txId: string,
  patch: Partial<{
    type: TransactionType;
    amountPaise: number;
    category: FinanceCategory;
    title: string;
    notes: string | null;
    transactionDate: string;
  }>,
): Promise<TransactionDTO> {
  const [updated] = await db
    .update(transactions)
    .set({
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.amountPaise !== undefined
        ? { amountPaise: patch.amountPaise }
        : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      ...(patch.transactionDate !== undefined
        ? { transactionDate: patch.transactionDate }
        : {}),
    })
    .where(and(eq(transactions.id, txId), eq(transactions.userId, userId)))
    .returning();

  if (!updated) {
    throw new DomainError("Transaction not found.", 404);
  }

  return serializeTransaction(updated);
}

export async function deleteTransactionForUser(
  userId: string,
  txId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(transactions)
    .where(and(eq(transactions.id, txId), eq(transactions.userId, userId)))
    .returning({ id: transactions.id });

  if (!deleted) {
    throw new DomainError("Transaction not found.", 404);
  }
  return deleted.id;
}

export async function upsertBudgetForUser(
  userId: string,
  input: { monthKey: string; category: BudgetCategory; limitPaise: number },
): Promise<BudgetRecord> {
  const [saved] = await db
    .insert(budgets)
    .values({
      userId,
      monthKey: input.monthKey,
      category: input.category,
      limitPaise: input.limitPaise,
    })
    .onConflictDoUpdate({
      target: [budgets.userId, budgets.monthKey, budgets.category],
      set: {
        limitPaise: input.limitPaise,
        updatedAt: nowUTC(),
      },
    })
    .returning();

  if (!saved) {
    throw new DomainError("Failed to save budget.", 500);
  }
  return saved;
}

export async function deleteBudgetForUser(
  userId: string,
  budgetId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(budgets)
    .where(and(eq(budgets.id, budgetId), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });

  if (!deleted) {
    throw new DomainError("Budget not found.", 404);
  }
  return deleted.id;
}

export async function createSubscriptionForUser(
  userId: string,
  input: {
    name: string;
    amountPaise: number;
    category?: FinanceCategory;
    billingCycle?: BillingCycle;
    nextBillingDate: string;
    isActive?: boolean;
    autoLogExpense?: boolean;
    notes?: string | null;
  },
): Promise<SubscriptionDTO> {
  const [created] = await db
    .insert(subscriptions)
    .values({
      userId,
      name: input.name,
      amountPaise: input.amountPaise,
      category: input.category ?? "SUBSCRIPTIONS",
      billingCycle: input.billingCycle ?? "MONTHLY",
      nextBillingDate: input.nextBillingDate,
      isActive: input.isActive ?? true,
      autoLogExpense: input.autoLogExpense ?? true,
      notes: input.notes ?? null,
    })
    .returning();

  if (!created) {
    throw new DomainError("Failed to create subscription.", 500);
  }
  return serializeSubscription(created);
}

export async function updateSubscriptionForUser(
  userId: string,
  subId: string,
  patch: Partial<{
    name: string;
    amountPaise: number;
    category: FinanceCategory;
    billingCycle: BillingCycle;
    nextBillingDate: string;
    isActive: boolean;
    autoLogExpense: boolean;
    notes: string | null;
  }>,
): Promise<SubscriptionDTO> {
  const [updated] = await db
    .update(subscriptions)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.amountPaise !== undefined
        ? { amountPaise: patch.amountPaise }
        : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.billingCycle !== undefined
        ? { billingCycle: patch.billingCycle }
        : {}),
      ...(patch.nextBillingDate !== undefined
        ? { nextBillingDate: patch.nextBillingDate }
        : {}),
      ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
      ...(patch.autoLogExpense !== undefined
        ? { autoLogExpense: patch.autoLogExpense }
        : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    })
    .where(and(eq(subscriptions.id, subId), eq(subscriptions.userId, userId)))
    .returning();

  if (!updated) {
    throw new DomainError("Subscription not found.", 404);
  }
  return serializeSubscription(updated);
}

export async function deleteSubscriptionForUser(
  userId: string,
  subId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(subscriptions)
    .where(and(eq(subscriptions.id, subId), eq(subscriptions.userId, userId)))
    .returning({ id: subscriptions.id });

  if (!deleted) {
    throw new DomainError("Subscription not found.", 404);
  }
  return deleted.id;
}

export async function renewSubscriptionCycleForUser(
  userId: string,
  subId: string,
): Promise<{ subscription: SubscriptionDTO; transaction: TransactionDTO }> {
  const todayKey = getISTDateKey();

  const outcome = await db.transaction(async (tx) => {
    const [sub] = await tx
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.id, subId), eq(subscriptions.userId, userId)));

    if (!sub) {
      throw new DomainError("Subscription not found.", 404);
    }

    const txDate = sub.nextBillingDate <= todayKey ? sub.nextBillingDate : todayKey;
    const nextDate = advanceBillingDate(sub.nextBillingDate, sub.billingCycle);

    const [createdTx] = await tx
      .insert(transactions)
      .values({
        userId,
        type: "EXPENSE",
        amountPaise: sub.amountPaise,
        category: sub.category,
        title: `${sub.name} (Renewal)`,
        notes: sub.notes,
        transactionDate: txDate,
        sourceModule: "SUBSCRIPTION",
        sourceId: sub.id,
      })
      .returning();

    const [updatedSub] = await tx
      .update(subscriptions)
      .set({ nextBillingDate: nextDate })
      .where(and(eq(subscriptions.id, sub.id), eq(subscriptions.userId, userId)))
      .returning();

    if (!createdTx || !updatedSub) {
      throw new DomainError("Failed to renew subscription.", 500);
    }

    return { createdTx, updatedSub };
  });

  await eventBus.emit("EXPENSE_LOGGED", {
    transactionId: outcome.createdTx.id,
    amount: outcome.createdTx.amountPaise / 100,
    category: outcome.createdTx.category,
    occurredAtUtc: nowUTC().toISOString(),
  });

  return {
    subscription: serializeSubscription(outcome.updatedSub),
    transaction: serializeTransaction(outcome.createdTx),
  };
}

export async function createSavingsGoalForUser(
  userId: string,
  input: {
    title: string;
    goalId?: string | null;
    targetPaise: number;
    savedPaise?: number;
    targetDate?: string | null;
  },
): Promise<SavingsGoalDTO> {
  let goalTitle: string | null = null;
  if (input.goalId) {
    const [g] = await db
      .select({ id: goals.id, title: goals.title })
      .from(goals)
      .where(and(eq(goals.id, input.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
    goalTitle = g.title;
  }

  const outcome = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(savingsGoals)
      .values({
        userId,
        goalId: input.goalId ?? null,
        title: input.title,
        targetPaise: input.targetPaise,
        savedPaise: input.savedPaise ?? 0,
        targetDate: input.targetDate ?? null,
      })
      .returning();

    if (!created) {
      throw new DomainError("Failed to create savings goal.", 500);
    }

    let newlyCompletedGoal = false;
    if (created.goalId) {
      newlyCompletedGoal = await syncParentGoalFromSavings(
        tx,
        userId,
        created.goalId,
        created.savedPaise,
        created.targetPaise,
      );
    }

    return { created, newlyCompletedGoal };
  });

  if (outcome.newlyCompletedGoal && outcome.created.goalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.created.goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  return serializeSavingsGoal(outcome.created, goalTitle);
}

export async function updateSavingsGoalForUser(
  userId: string,
  savingsGoalId: string,
  patch: Partial<{
    title: string;
    goalId: string | null;
    targetPaise: number;
    savedPaise: number;
    contributePaise: number;
    targetDate: string | null;
  }>,
): Promise<SavingsGoalDTO> {
  if (patch.goalId) {
    const [g] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, patch.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
  }

  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(savingsGoals)
      .where(
        and(eq(savingsGoals.id, savingsGoalId), eq(savingsGoals.userId, userId)),
      );

    if (!existing) {
      throw new DomainError("Savings goal not found.", 404);
    }

    const nextSaved =
      patch.contributePaise !== undefined
        ? Math.max(0, existing.savedPaise + patch.contributePaise)
        : patch.savedPaise !== undefined
          ? Math.max(0, patch.savedPaise)
          : existing.savedPaise;

    const nextTarget = patch.targetPaise ?? existing.targetPaise;

    const [updated] = await tx
      .update(savingsGoals)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.goalId !== undefined ? { goalId: patch.goalId } : {}),
        ...(patch.targetPaise !== undefined
          ? { targetPaise: patch.targetPaise }
          : {}),
        ...(patch.targetDate !== undefined
          ? { targetDate: patch.targetDate }
          : {}),
        savedPaise: nextSaved,
      })
      .where(
        and(eq(savingsGoals.id, savingsGoalId), eq(savingsGoals.userId, userId)),
      )
      .returning();

    if (!updated) {
      throw new DomainError("Savings goal not found.", 404);
    }

    let newlyCompletedGoal = false;
    if (updated.goalId) {
      newlyCompletedGoal = await syncParentGoalFromSavings(
        tx,
        userId,
        updated.goalId,
        nextSaved,
        nextTarget,
      );
    }

    let goalTitle: string | null = null;
    if (updated.goalId) {
      const [g] = await tx
        .select({ title: goals.title })
        .from(goals)
        .where(eq(goals.id, updated.goalId));
      goalTitle = g?.title ?? null;
    }

    return { updated, goalTitle, newlyCompletedGoal };
  });

  if (outcome.newlyCompletedGoal && outcome.updated.goalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.updated.goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  return serializeSavingsGoal(outcome.updated, outcome.goalTitle);
}

export async function deleteSavingsGoalForUser(
  userId: string,
  savingsGoalId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(savingsGoals)
    .where(
      and(eq(savingsGoals.id, savingsGoalId), eq(savingsGoals.userId, userId)),
    )
    .returning({ id: savingsGoals.id });

  if (!deleted) {
    throw new DomainError("Savings goal not found.", 404);
  }
  return deleted.id;
}

export { EXPENSE_CATEGORY_LABELS } from "@/lib/currency";
export { EXPENSE_CATEGORIES };
