import { and, asc, desc, eq, gte, isNull, lte, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { transactions, type FinanceCategory } from "@/db/schema/finance";
import { dailyHealthMetrics, workouts } from "@/db/schema/fitness";
import { goals, type GoalCategory, type GoalHorizon, type GoalStatus } from "@/db/schema/goals";
import { habitLogs, habits } from "@/db/schema/habits";
import { journalEntries } from "@/db/schema/journal";
import { timeBlocks } from "@/db/schema/planner";
import { routines, routineStepLogs, routineSteps } from "@/db/schema/routines";
import { tasks } from "@/db/schema/tasks";
import {
  addDaysToISTDateKey,
  getISTDateKey,
  getLastNDatesIST,
} from "@/lib/date";
import { computeGoalPercent } from "@/lib/services/goals";

export type AnalyticsWindowDays = 7 | 30 | 90;

export interface DailyVelocityPoint {
  dateKey: string;
  tasksCompleted: number;
  focusHours: number;
}

export interface ConsistencyHeatmapDay {
  dateKey: string;
  habitsCompleted: number;
  routinesCompleted: number;
  workoutsCompleted: number;
  totalScore: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4;
}

export interface VitalityMoodPoint {
  dateKey: string;
  sleepHours: number | null;
  workoutsCount: number;
  moodScore: number | null;
  energyScore: number | null;
}

export interface CashflowPoint {
  dateKey: string;
  incomePaise: number;
  expensePaise: number;
}

export interface ExpenseCategorySummary {
  category: FinanceCategory;
  amountPaise: number;
  sharePercent: number;
}

export interface GoalTelemetryItem {
  id: string;
  title: string;
  category: GoalCategory;
  horizon: GoalHorizon;
  status: GoalStatus;
  progressPercent: number;
  targetDate: string | null;
}

export interface AnalyticsDashboardData {
  todayKey: string;
  windowDays: AnalyticsWindowDays;
  startKey: string;
  summary: {
    lifeBalanceScore: number;
    taskCompletionRate: number;
    habitConsistencyRate: number;
    routineConsistencyRate: number;
    workoutAdherenceRate: number;
    tasksCompletedCount: number;
    tasksTotalCount: number;
    totalFocusHours: number;
    plannedFocusHours: number;
    totalIncomePaise: number;
    totalExpensePaise: number;
    netSavingsPaise: number;
    savingsRatePercent: number;
    avgMoodScore: number | null;
    avgEnergyScore: number | null;
    avgSleepHours: number | null;
    workoutsCompletedCount: number;
    journalEntriesCount: number;
  };
  dailyVelocity: DailyVelocityPoint[];
  heatmap30d: ConsistencyHeatmapDay[];
  vitalityMoodSeries: VitalityMoodPoint[];
  cashflowSeries: CashflowPoint[];
  topExpenseCategories: ExpenseCategorySummary[];
  goalsProgress: GoalTelemetryItem[];
}

export async function getAnalyticsDashboardData(
  userId: string,
  windowDays: AnalyticsWindowDays = 30,
): Promise<AnalyticsDashboardData> {
  const todayKey = getISTDateKey();
  const windowDates = getLastNDatesIST(windowDays, todayKey);
  const startKey =
    windowDates[0] ?? addDaysToISTDateKey(todayKey, -(windowDays - 1));
  const heatmapDates = getLastNDatesIST(30, todayKey);
  const heatmapStartKey =
    heatmapDates[0] ?? addDaysToISTDateKey(todayKey, -29);
  const queryStartKey =
    startKey < heatmapStartKey ? startKey : heatmapStartKey;

  // Batch 1: Execution, Habits & Routines (max 5 concurrent queries friendly)
  const [
    taskRows,
    blockRows,
    activeHabitRows,
    habitLogRows,
    routineRows,
  ] = await Promise.all([
    db
      .select({
        id: tasks.id,
        status: tasks.status,
        dueDate: tasks.dueDate,
        completedAt: tasks.completedAt,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
          or(
            and(gte(tasks.dueDate, startKey), lte(tasks.dueDate, todayKey)),
            ne(tasks.status, "COMPLETED"),
            eq(tasks.status, "COMPLETED"),
          ),
        ),
      ),
    db
      .select({
        blockDate: timeBlocks.blockDate,
        startMinute: timeBlocks.startMinute,
        endMinute: timeBlocks.endMinute,
        status: timeBlocks.status,
      })
      .from(timeBlocks)
      .where(
        and(
          eq(timeBlocks.userId, userId),
          gte(timeBlocks.blockDate, startKey),
          lte(timeBlocks.blockDate, todayKey),
        ),
      ),
    db
      .select({
        id: habits.id,
        frequency: habits.frequency,
      })
      .from(habits)
      .where(and(eq(habits.userId, userId), eq(habits.isArchived, false))),
    db
      .select({
        habitId: habitLogs.habitId,
        logDate: habitLogs.logDate,
        isCompleted: habitLogs.isCompleted,
      })
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, userId),
          gte(habitLogs.logDate, queryStartKey),
          lte(habitLogs.logDate, todayKey),
          eq(habitLogs.isCompleted, true),
        ),
      ),
    db
      .select({ id: routines.id, isActive: routines.isActive })
      .from(routines)
      .where(and(eq(routines.userId, userId), eq(routines.isActive, true))),
  ]);

  // Batch 2: Routine Steps/Logs, Fitness, Finance, Goals, Journal
  const [
    routineStepRows,
    routineStepLogRows,
    workoutRows,
    healthRows,
    txRows,
  ] = await Promise.all([
    db
      .select({ id: routineSteps.id, routineId: routineSteps.routineId })
      .from(routineSteps)
      .where(eq(routineSteps.userId, userId)),
    db
      .select({
        routineId: routineStepLogs.routineId,
        stepId: routineStepLogs.stepId,
        logDate: routineStepLogs.logDate,
      })
      .from(routineStepLogs)
      .where(
        and(
          eq(routineStepLogs.userId, userId),
          gte(routineStepLogs.logDate, queryStartKey),
          lte(routineStepLogs.logDate, todayKey),
          eq(routineStepLogs.isCompleted, true),
        ),
      ),
    db
      .select({
        workoutDate: workouts.workoutDate,
        status: workouts.status,
      })
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          gte(workouts.workoutDate, queryStartKey),
          lte(workouts.workoutDate, todayKey),
        ),
      ),
    db
      .select({
        metricDate: dailyHealthMetrics.metricDate,
        sleepHours: dailyHealthMetrics.sleepHours,
      })
      .from(dailyHealthMetrics)
      .where(
        and(
          eq(dailyHealthMetrics.userId, userId),
          gte(dailyHealthMetrics.metricDate, startKey),
          lte(dailyHealthMetrics.metricDate, todayKey),
        ),
      ),
    db
      .select({
        type: transactions.type,
        amountPaise: transactions.amountPaise,
        category: transactions.category,
        transactionDate: transactions.transactionDate,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.transactionDate, startKey),
          lte(transactions.transactionDate, todayKey),
        ),
      ),
  ]);

  const [goalRows, journalRows] = await Promise.all([
    db
      .select()
      .from(goals)
      .where(and(eq(goals.userId, userId), ne(goals.status, "ARCHIVED")))
      .orderBy(asc(goals.status), desc(goals.updatedAt)),
    db
      .select({
        entryDate: journalEntries.entryDate,
        moodScore: journalEntries.moodScore,
        energyScore: journalEntries.energyScore,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, userId),
          gte(journalEntries.entryDate, startKey),
          lte(journalEntries.entryDate, todayKey),
        ),
      ),
  ]);

  // 1. Execution velocity & task completion rate
  const completedTasksByDate = new Map<string, number>();
  let tasksCompletedCount = 0;
  let tasksInWindowCount = 0;

  for (const t of taskRows) {
    const completedDateKey = t.completedAt ? getISTDateKey(t.completedAt) : null;
    const completedInWindow =
      t.status === "COMPLETED" &&
      completedDateKey !== null &&
      completedDateKey >= startKey &&
      completedDateKey <= todayKey;
    const dueInWindow =
      t.dueDate !== null && t.dueDate >= startKey && t.dueDate <= todayKey;

    if (completedInWindow && completedDateKey) {
      tasksCompletedCount += 1;
      completedTasksByDate.set(
        completedDateKey,
        (completedTasksByDate.get(completedDateKey) ?? 0) + 1,
      );
    }
    if (completedInWindow || dueInWindow) {
      tasksInWindowCount += 1;
    }
  }

  const taskCompletionRate =
    tasksInWindowCount > 0
      ? Math.round((tasksCompletedCount / tasksInWindowCount) * 100)
      : 0;

  const focusMinutesByDate = new Map<string, number>();
  let totalFocusMinutes = 0;
  let plannedFocusMinutes = 0;

  for (const blk of blockRows) {
    const duration = Math.max(0, blk.endMinute - blk.startMinute);
    if (blk.status !== "SKIPPED") {
      plannedFocusMinutes += duration;
    }
    if (blk.status === "COMPLETED") {
      totalFocusMinutes += duration;
      focusMinutesByDate.set(
        blk.blockDate,
        (focusMinutesByDate.get(blk.blockDate) ?? 0) + duration,
      );
    }
  }

  const dailyVelocity: DailyVelocityPoint[] = windowDates.map((dKey) => ({
    dateKey: dKey,
    tasksCompleted: completedTasksByDate.get(dKey) ?? 0,
    focusHours:
      Math.round(((focusMinutesByDate.get(dKey) ?? 0) / 60) * 10) / 10,
  }));

  // 2. Habit & Routine consistency + 30-day heatmap
  const dailyHabitsCount = activeHabitRows.filter(
    (h) => h.frequency === "DAILY",
  ).length;
  const habitsCompletedByDate = new Map<string, number>();
  let habitsCompletedInWindow = 0;

  for (const log of habitLogRows) {
    habitsCompletedByDate.set(
      log.logDate,
      (habitsCompletedByDate.get(log.logDate) ?? 0) + 1,
    );
    if (log.logDate >= startKey && log.logDate <= todayKey) {
      habitsCompletedInWindow += 1;
    }
  }

  const habitDenominator =
    dailyHabitsCount > 0
      ? dailyHabitsCount * windowDays
      : activeHabitRows.length * Math.max(1, Math.round(windowDays / 7));
  const habitConsistencyRate =
    habitDenominator > 0
      ? Math.min(100, Math.round((habitsCompletedInWindow / habitDenominator) * 100))
      : 0;

  const stepsByRoutine = new Map<string, number>();
  for (const s of routineStepRows) {
    stepsByRoutine.set(s.routineId, (stepsByRoutine.get(s.routineId) ?? 0) + 1);
  }

  const routineDoneStepSet = new Map<string, Set<string>>();
  for (const log of routineStepLogRows) {
    const key = `${log.routineId}:${log.logDate}`;
    const set = routineDoneStepSet.get(key) ?? new Set<string>();
    set.add(log.stepId);
    routineDoneStepSet.set(key, set);
  }

  const routinesCompletedByDate = new Map<string, number>();
  let routinesCompletedInWindow = 0;

  for (const dKey of heatmapDates) {
    let completedToday = 0;
    for (const r of routineRows) {
      const totalSteps = stepsByRoutine.get(r.id) ?? 0;
      const doneSteps = routineDoneStepSet.get(`${r.id}:${dKey}`)?.size ?? 0;
      if (totalSteps > 0 && doneSteps >= totalSteps) {
        completedToday += 1;
      }
    }
    routinesCompletedByDate.set(dKey, completedToday);
  }

  for (const dKey of windowDates) {
    let completedOnDate = routinesCompletedByDate.get(dKey);
    if (completedOnDate === undefined) {
      completedOnDate = 0;
      for (const r of routineRows) {
        const totalSteps = stepsByRoutine.get(r.id) ?? 0;
        const doneSteps = routineDoneStepSet.get(`${r.id}:${dKey}`)?.size ?? 0;
        if (totalSteps > 0 && doneSteps >= totalSteps) {
          completedOnDate += 1;
        }
      }
    }
    routinesCompletedInWindow += completedOnDate;
  }

  const routineConsistencyRate =
    routineRows.length > 0
      ? Math.min(
          100,
          Math.round(
            (routinesCompletedInWindow / (routineRows.length * windowDays)) *
              100,
          ),
        )
      : 0;

  const workoutsCompletedByDate = new Map<string, number>();
  let workoutsCompletedCount = 0;
  for (const w of workoutRows) {
    if (w.status !== "COMPLETED") continue;
    workoutsCompletedByDate.set(
      w.workoutDate,
      (workoutsCompletedByDate.get(w.workoutDate) ?? 0) + 1,
    );
    if (w.workoutDate >= startKey && w.workoutDate <= todayKey) {
      workoutsCompletedCount += 1;
    }
  }

  const targetWorkouts = Math.max(1, Math.round((windowDays / 7) * 3));
  const workoutAdherenceRate = Math.min(
    100,
    Math.round((workoutsCompletedCount / targetWorkouts) * 100),
  );

  const heatmap30d: ConsistencyHeatmapDay[] = heatmapDates.map((dKey) => {
    const hCount = habitsCompletedByDate.get(dKey) ?? 0;
    const rCount = routinesCompletedByDate.get(dKey) ?? 0;
    const wCount = workoutsCompletedByDate.get(dKey) ?? 0;
    const totalScore = hCount + rCount * 2 + wCount * 2;
    const intensityLevel: 0 | 1 | 2 | 3 | 4 =
      totalScore === 0
        ? 0
        : totalScore <= 2
          ? 1
          : totalScore <= 4
            ? 2
            : totalScore <= 7
              ? 3
              : 4;
    return {
      dateKey: dKey,
      habitsCompleted: hCount,
      routinesCompleted: rCount,
      workoutsCompleted: wCount,
      totalScore,
      intensityLevel,
    };
  });

  // Composite Life Balance Score (reweighted across configured pillars)
  const weightedComponents: Array<{ score: number; weight: number }> = [];
  if (tasksInWindowCount > 0) {
    weightedComponents.push({ score: taskCompletionRate, weight: 0.25 });
  }
  if (activeHabitRows.length > 0) {
    weightedComponents.push({ score: habitConsistencyRate, weight: 0.3 });
  }
  if (routineRows.length > 0) {
    weightedComponents.push({ score: routineConsistencyRate, weight: 0.25 });
  }
  if (workoutRows.length > 0) {
    weightedComponents.push({ score: workoutAdherenceRate, weight: 0.2 });
  }

  const totalWeight = weightedComponents.reduce((s, c) => s + c.weight, 0);
  const lifeBalanceScore =
    totalWeight > 0
      ? Math.round(
          weightedComponents.reduce(
            (sum, c) => sum + c.score * (c.weight / totalWeight),
            0,
          ),
        )
      : 0;

  // 3. Vitality & Mood correlation
  const sleepByDate = new Map<string, number>();
  const sleepValues: number[] = [];
  for (const row of healthRows) {
    if (row.sleepHours !== null) {
      const rounded = Math.round(row.sleepHours * 10) / 10;
      sleepByDate.set(row.metricDate, rounded);
      sleepValues.push(rounded);
    }
  }

  const moodByDate = new Map<string, { moodSum: number; moodN: number; energySum: number; energyN: number }>();
  const allMoods: number[] = [];
  const allEnergies: number[] = [];
  for (const j of journalRows) {
    const bucket = moodByDate.get(j.entryDate) ?? {
      moodSum: 0,
      moodN: 0,
      energySum: 0,
      energyN: 0,
    };
    if (j.moodScore !== null) {
      bucket.moodSum += j.moodScore;
      bucket.moodN += 1;
      allMoods.push(j.moodScore);
    }
    if (j.energyScore !== null) {
      bucket.energySum += j.energyScore;
      bucket.energyN += 1;
      allEnergies.push(j.energyScore);
    }
    moodByDate.set(j.entryDate, bucket);
  }

  const vitalityMoodSeries: VitalityMoodPoint[] = windowDates.map((dKey) => {
    const mb = moodByDate.get(dKey);
    return {
      dateKey: dKey,
      sleepHours: sleepByDate.get(dKey) ?? null,
      workoutsCount: workoutsCompletedByDate.get(dKey) ?? 0,
      moodScore:
        mb && mb.moodN > 0
          ? Math.round((mb.moodSum / mb.moodN) * 10) / 10
          : null,
      energyScore:
        mb && mb.energyN > 0
          ? Math.round((mb.energySum / mb.energyN) * 10) / 10
          : null,
    };
  });

  // 4. Financial cashflow & category split
  const cashflowByDate = new Map<string, { incomePaise: number; expensePaise: number }>();
  const categoryTotals = new Map<FinanceCategory, number>();
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  for (const tx of txRows) {
    const bucket = cashflowByDate.get(tx.transactionDate) ?? {
      incomePaise: 0,
      expensePaise: 0,
    };
    if (tx.type === "INCOME") {
      totalIncomePaise += tx.amountPaise;
      bucket.incomePaise += tx.amountPaise;
    } else {
      totalExpensePaise += tx.amountPaise;
      bucket.expensePaise += tx.amountPaise;
      categoryTotals.set(
        tx.category,
        (categoryTotals.get(tx.category) ?? 0) + tx.amountPaise,
      );
    }
    cashflowByDate.set(tx.transactionDate, bucket);
  }

  const cashflowSeries: CashflowPoint[] = windowDates.map((dKey) => ({
    dateKey: dKey,
    incomePaise: cashflowByDate.get(dKey)?.incomePaise ?? 0,
    expensePaise: cashflowByDate.get(dKey)?.expensePaise ?? 0,
  }));

  const topExpenseCategories: ExpenseCategorySummary[] = Array.from(
    categoryTotals.entries(),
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

  const netSavingsPaise = totalIncomePaise - totalExpensePaise;
  const savingsRatePercent =
    totalIncomePaise > 0
      ? Math.round((netSavingsPaise / totalIncomePaise) * 100)
      : 0;

  // 5. Goals horizon progress
  const goalsProgress: GoalTelemetryItem[] = goalRows.map((g) => ({
    id: g.id,
    title: g.title,
    category: g.category,
    horizon: g.horizon,
    status: g.status,
    progressPercent: computeGoalPercent(g.currentValue, g.targetValue),
    targetDate: g.targetDate ?? null,
  }));

  return {
    todayKey,
    windowDays,
    startKey,
    summary: {
      lifeBalanceScore,
      taskCompletionRate,
      habitConsistencyRate,
      routineConsistencyRate,
      workoutAdherenceRate,
      tasksCompletedCount,
      tasksTotalCount: tasksInWindowCount,
      totalFocusHours: Math.round((totalFocusMinutes / 60) * 10) / 10,
      plannedFocusHours: Math.round((plannedFocusMinutes / 60) * 10) / 10,
      totalIncomePaise,
      totalExpensePaise,
      netSavingsPaise,
      savingsRatePercent,
      avgMoodScore:
        allMoods.length > 0
          ? Math.round(
              (allMoods.reduce((s, v) => s + v, 0) / allMoods.length) * 10,
            ) / 10
          : null,
      avgEnergyScore:
        allEnergies.length > 0
          ? Math.round(
              (allEnergies.reduce((s, v) => s + v, 0) / allEnergies.length) *
                10,
            ) / 10
          : null,
      avgSleepHours:
        sleepValues.length > 0
          ? Math.round(
              (sleepValues.reduce((s, v) => s + v, 0) / sleepValues.length) *
                10,
            ) / 10
          : null,
      workoutsCompletedCount,
      journalEntriesCount: journalRows.length,
    },
    dailyVelocity,
    heatmap30d,
    vitalityMoodSeries,
    cashflowSeries,
    topExpenseCategories,
    goalsProgress,
  };
}
