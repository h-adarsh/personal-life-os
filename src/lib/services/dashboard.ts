import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { budgets, transactions } from "@/db/schema/finance";
import { dailyHealthMetrics, workouts } from "@/db/schema/fitness";
import { goals } from "@/db/schema/goals";
import { journalEntries } from "@/db/schema/journal";
import { groceryItems, mealPlans, recipes, type MealSlot } from "@/db/schema/meals";
import { routines, routineStepLogs, routineSteps } from "@/db/schema/routines";
import { tasks } from "@/db/schema/tasks";
import {
  getISTCurrentMinute,
  getISTDateKey,
  getISTMonthKey,
  getMonthDateRangeIST,
} from "@/lib/date";
import { getAnalyticsDashboardData } from "@/lib/services/analytics";
import {
  listTimeBlocksForDate,
  serializeTask,
  type TaskDTO,
  type TimeBlockDTO,
} from "@/lib/services/execution";
import { computeGoalPercent } from "@/lib/services/goals";
import { listHabitsForUser, type HabitDTO } from "@/lib/services/habits";

export interface HomeDashboardData {
  todayKey: string;
  currentMinuteIST: number;
  kpis: {
    todayTasksCompleted: number;
    todayTasksTotal: number;
    dailyHabitRate: number;
    topStreak: number;
    plannedMinutesToday: number;
    activeGoalsCount: number;
    activeGoalsAvgPercent: number;
  };
  todayBlocks: TimeBlockDTO[];
  priorityTasks: TaskDTO[];
  todayHabits: HabitDTO[];
  financeSnapshot: {
    monthKey: string;
    todaySpendPaise: number;
    monthIncomePaise: number;
    monthSpendPaise: number;
    monthBudgetPaise: number | null;
  };
  vitalitySnapshot: {
    waterMl: number;
    steps: number;
    sleepHours: number | null;
    weightKg: number | null;
    workoutsCompletedToday: number;
    workoutsPlannedToday: number;
    lastWorkoutTitle: string | null;
  };
  dailyOperationsSnapshot: {
    routinesCompletedCount: number;
    routinesTotalCount: number;
    routineStepsCompleted: number;
    routineStepsTotal: number;
    morningStepsCompleted: number;
    morningStepsTotal: number;
    nightStepsCompleted: number;
    nightStepsTotal: number;
    todayMeals: Array<{
      slot: MealSlot;
      title: string;
      isLogged: boolean;
    }>;
    pendingGroceriesCount: number;
    pendingGroceriesEstimatedPaise: number;
  };
  telemetrySnapshot: {
    todayMoodScore: number | null;
    todayEnergyScore: number | null;
    hasTodayReflection: boolean;
    latestTodayReflectionTitle: string | null;
    weeklyLifeConsistencyPercent: number;
  };
}

export async function getHomeDashboardData(
  userId: string,
): Promise<HomeDashboardData> {
  const todayKey = getISTDateKey();
  const monthKey = getISTMonthKey(todayKey);
  const monthRange = getMonthDateRangeIST(monthKey);
  const currentMinuteIST = getISTCurrentMinute();

  const [
    todayBlocks,
    todayOrOverdueTasks,
    activeHabits,
    activeGoalRows,
    monthTxRows,
    overallBudgetRows,
    todayMetricRows,
    todayWorkoutRows,
  ] = await Promise.all([
    listTimeBlocksForDate(userId, todayKey),
    db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
          or(
            eq(tasks.dueDate, todayKey),
            and(ne(tasks.status, "COMPLETED"), lte(tasks.dueDate, todayKey)),
            and(ne(tasks.status, "COMPLETED"), eq(tasks.priority, "HIGH")),
          ),
        ),
      )
      .orderBy(asc(tasks.dueDate), asc(tasks.position), desc(tasks.createdAt)),
    listHabitsForUser(userId, { includeArchived: false, windowDays: 45 }),
    db
      .select({
        id: goals.id,
        currentValue: goals.currentValue,
        targetValue: goals.targetValue,
      })
      .from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.status, "ACTIVE"))),
    db
      .select({
        type: transactions.type,
        amountPaise: transactions.amountPaise,
        transactionDate: transactions.transactionDate,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.transactionDate, monthRange.startKey),
          lte(transactions.transactionDate, monthRange.endKey),
        ),
      ),
    db
      .select({ limitPaise: budgets.limitPaise })
      .from(budgets)
      .where(
        and(
          eq(budgets.userId, userId),
          eq(budgets.monthKey, monthKey),
          eq(budgets.category, "OVERALL"),
        ),
      ),
    db
      .select()
      .from(dailyHealthMetrics)
      .where(
        and(
          eq(dailyHealthMetrics.userId, userId),
          eq(dailyHealthMetrics.metricDate, todayKey),
        ),
      ),
    db
      .select({
        title: workouts.title,
        status: workouts.status,
      })
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          eq(workouts.workoutDate, todayKey),
        ),
      )
      .orderBy(desc(workouts.createdAt)),
  ]);

  const serializedTasks = todayOrOverdueTasks.map(serializeTask);
  const tasksDueToday = serializedTasks.filter((t) => t.dueDate === todayKey);
  const todayTasksCompleted = tasksDueToday.filter(
    (t) => t.status === "COMPLETED",
  ).length;
  const todayTasksTotal = tasksDueToday.length;

  const priorityTasks = serializedTasks
    .filter((t) => t.status !== "COMPLETED")
    .slice(0, 8);

  const completedHabitsToday = activeHabits.filter(
    (h) => h.todayCompleted,
  ).length;
  const dailyHabitRate =
    activeHabits.length > 0
      ? Math.round((completedHabitsToday / activeHabits.length) * 100)
      : 0;
  const topStreak = activeHabits.reduce(
    (max, h) => Math.max(max, h.metrics.currentStreak),
    0,
  );

  const plannedMinutesToday = todayBlocks.reduce(
    (acc, blk) => acc + (blk.endMinute - blk.startMinute),
    0,
  );

  const activeGoalsCount = activeGoalRows.length;
  const activeGoalsAvgPercent =
    activeGoalsCount > 0
      ? Math.round(
          activeGoalRows.reduce(
            (sum, g) => sum + computeGoalPercent(g.currentValue, g.targetValue),
            0,
          ) / activeGoalsCount,
        )
      : 0;

  let todaySpendPaise = 0;
  let monthIncomePaise = 0;
  let monthSpendPaise = 0;
  for (const tx of monthTxRows) {
    if (tx.type === "INCOME") {
      monthIncomePaise += tx.amountPaise;
    } else {
      monthSpendPaise += tx.amountPaise;
      if (tx.transactionDate === todayKey) {
        todaySpendPaise += tx.amountPaise;
      }
    }
  }

  const todayMetric = todayMetricRows[0];
  const workoutsCompletedToday = todayWorkoutRows.filter(
    (w) => w.status === "COMPLETED",
  ).length;
  const workoutsPlannedToday = todayWorkoutRows.filter(
    (w) => w.status === "PLANNED",
  ).length;

  const [
    todayMealPlanRows,
    activeGroceryRows,
    activeRoutineRows,
    routineStepRows,
    todayStepLogRows,
  ] = await Promise.all([
    db
      .select({
        slot: mealPlans.slot,
        customTitle: mealPlans.customTitle,
        recipeId: mealPlans.recipeId,
        isLogged: mealPlans.isLogged,
      })
      .from(mealPlans)
      .where(
        and(eq(mealPlans.userId, userId), eq(mealPlans.planDate, todayKey)),
      ),
    db
      .select({
        estimatedPaise: groceryItems.estimatedPaise,
      })
      .from(groceryItems)
      .where(
        and(
          eq(groceryItems.userId, userId),
          eq(groceryItems.isPurchased, false),
          isNull(groceryItems.checkedOutAt),
        ),
      ),
    db
      .select({
        id: routines.id,
        routineType: routines.routineType,
      })
      .from(routines)
      .where(and(eq(routines.userId, userId), eq(routines.isActive, true))),
    db
      .select({
        id: routineSteps.id,
        routineId: routineSteps.routineId,
      })
      .from(routineSteps)
      .where(eq(routineSteps.userId, userId)),
    db
      .select({
        stepId: routineStepLogs.stepId,
        isCompleted: routineStepLogs.isCompleted,
      })
      .from(routineStepLogs)
      .where(
        and(
          eq(routineStepLogs.userId, userId),
          eq(routineStepLogs.logDate, todayKey),
          eq(routineStepLogs.isCompleted, true),
        ),
      ),
  ]);

  const linkedRecipeIds = todayMealPlanRows
    .map((m) => m.recipeId)
    .filter((id): id is string => Boolean(id));
  const mealRecipeTitleMap = new Map<string, string>();
  if (linkedRecipeIds.length > 0) {
    const mealRecipeRows = await db
      .select({ id: recipes.id, title: recipes.title })
      .from(recipes)
      .where(
        and(eq(recipes.userId, userId), inArray(recipes.id, linkedRecipeIds)),
      );
    for (const r of mealRecipeRows) {
      mealRecipeTitleMap.set(r.id, r.title);
    }
  }

  const slotOrder: Record<MealSlot, number> = {
    BREAKFAST: 0,
    LUNCH: 1,
    SNACK: 2,
    DINNER: 3,
  };
  const todayMeals = todayMealPlanRows
    .map((m) => ({
      slot: m.slot,
      title:
        (m.recipeId ? mealRecipeTitleMap.get(m.recipeId) : undefined) ??
        m.customTitle ??
        "Planned meal",
      isLogged: m.isLogged,
    }))
    .sort((a, b) => slotOrder[a.slot] - slotOrder[b.slot]);

  const completedStepIds = new Set(todayStepLogRows.map((l) => l.stepId));
  let routinesCompletedCount = 0;
  let routineStepsCompleted = 0;
  let routineStepsTotal = 0;
  let morningStepsCompleted = 0;
  let morningStepsTotal = 0;
  let nightStepsCompleted = 0;
  let nightStepsTotal = 0;

  for (const r of activeRoutineRows) {
    const rSteps = routineStepRows.filter((s) => s.routineId === r.id);
    const doneCount = rSteps.filter((s) => completedStepIds.has(s.id)).length;
    routineStepsTotal += rSteps.length;
    routineStepsCompleted += doneCount;
    if (rSteps.length > 0 && doneCount === rSteps.length) {
      routinesCompletedCount += 1;
    }
    if (r.routineType === "MORNING") {
      morningStepsTotal += rSteps.length;
      morningStepsCompleted += doneCount;
    } else if (r.routineType === "NIGHT") {
      nightStepsTotal += rSteps.length;
      nightStepsCompleted += doneCount;
    }
  }

  const pendingGroceriesCount = activeGroceryRows.length;
  const pendingGroceriesEstimatedPaise = activeGroceryRows.reduce(
    (sum, item) => sum + item.estimatedPaise,
    0,
  );

  const [todayJournalRows, analytics7d] = await Promise.all([
    db
      .select({
        title: journalEntries.title,
        moodScore: journalEntries.moodScore,
        energyScore: journalEntries.energyScore,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, userId),
          eq(journalEntries.entryDate, todayKey),
        ),
      )
      .orderBy(desc(journalEntries.updatedAt)),
    getAnalyticsDashboardData(userId, 7),
  ]);

  const latestJournal = todayJournalRows[0];
  const latestMood =
    todayJournalRows.find((r) => r.moodScore !== null)?.moodScore ?? null;
  const latestEnergy =
    todayJournalRows.find((r) => r.energyScore !== null)?.energyScore ?? null;

  return {
    todayKey,
    currentMinuteIST,
    kpis: {
      todayTasksCompleted,
      todayTasksTotal,
      dailyHabitRate,
      topStreak,
      plannedMinutesToday,
      activeGoalsCount,
      activeGoalsAvgPercent,
    },
    todayBlocks,
    priorityTasks,
    todayHabits: activeHabits,
    financeSnapshot: {
      monthKey,
      todaySpendPaise,
      monthIncomePaise,
      monthSpendPaise,
      monthBudgetPaise: overallBudgetRows[0]?.limitPaise ?? null,
    },
    vitalitySnapshot: {
      waterMl: todayMetric?.waterMl ?? 0,
      steps: todayMetric?.steps ?? 0,
      sleepHours:
        todayMetric?.sleepHours !== null && todayMetric?.sleepHours !== undefined
          ? Math.round(todayMetric.sleepHours * 100) / 100
          : null,
      weightKg:
        todayMetric?.weightKg !== null && todayMetric?.weightKg !== undefined
          ? Math.round(todayMetric.weightKg * 100) / 100
          : null,
      workoutsCompletedToday,
      workoutsPlannedToday,
      lastWorkoutTitle: todayWorkoutRows[0]?.title ?? null,
    },
    dailyOperationsSnapshot: {
      routinesCompletedCount,
      routinesTotalCount: activeRoutineRows.length,
      routineStepsCompleted,
      routineStepsTotal,
      morningStepsCompleted,
      morningStepsTotal,
      nightStepsCompleted,
      nightStepsTotal,
      todayMeals,
      pendingGroceriesCount,
      pendingGroceriesEstimatedPaise,
    },
    telemetrySnapshot: {
      todayMoodScore: latestMood,
      todayEnergyScore: latestEnergy,
      hasTodayReflection: todayJournalRows.length > 0,
      latestTodayReflectionTitle: latestJournal?.title ?? null,
      weeklyLifeConsistencyPercent: analytics7d.summary.lifeBalanceScore,
    },
  };
}
