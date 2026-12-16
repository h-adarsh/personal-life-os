import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema/auth";
import {
  budgets,
  savingsGoals,
  subscriptions,
  transactions,
} from "@/db/schema/finance";
import {
  dailyHealthMetrics,
  exerciseLogs,
  workouts,
} from "@/db/schema/fitness";
import { goalMilestones, goals } from "@/db/schema/goals";
import { habitLogs, habits } from "@/db/schema/habits";
import { journalEntries } from "@/db/schema/journal";
import { groceryItems, mealPlans, recipes } from "@/db/schema/meals";
import { timeBlocks } from "@/db/schema/planner";
import { routines, routineStepLogs, routineSteps } from "@/db/schema/routines";
import { projects, tasks } from "@/db/schema/tasks";
import { IST_TIMEZONE, getISTDateKey, nowUTC } from "@/lib/date";

export async function buildFullLifeOSExport(userId: string) {
  const [
    userRows,
    projectRows,
    taskRows,
    timeBlockRows,
    goalRows,
    milestoneRows,
    habitRows,
    habitLogRows,
  ] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, userId)),
    db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(asc(projects.createdAt)),
    db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(desc(tasks.createdAt)),
    db
      .select()
      .from(timeBlocks)
      .where(eq(timeBlocks.userId, userId))
      .orderBy(desc(timeBlocks.blockDate)),
    db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(desc(goals.createdAt)),
    db
      .select()
      .from(goalMilestones)
      .where(eq(goalMilestones.userId, userId))
      .orderBy(asc(goalMilestones.position)),
    db
      .select()
      .from(habits)
      .where(eq(habits.userId, userId))
      .orderBy(asc(habits.position)),
    db
      .select()
      .from(habitLogs)
      .where(eq(habitLogs.userId, userId))
      .orderBy(desc(habitLogs.logDate)),
  ]);

  const [
    txRows,
    budgetRows,
    subRows,
    savingsRows,
    healthRows,
    workoutRows,
    exerciseRows,
  ] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.transactionDate)),
    db
      .select()
      .from(budgets)
      .where(eq(budgets.userId, userId))
      .orderBy(desc(budgets.monthKey)),
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(asc(subscriptions.nextBillingDate)),
    db
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.userId, userId))
      .orderBy(desc(savingsGoals.createdAt)),
    db
      .select()
      .from(dailyHealthMetrics)
      .where(eq(dailyHealthMetrics.userId, userId))
      .orderBy(desc(dailyHealthMetrics.metricDate)),
    db
      .select()
      .from(workouts)
      .where(eq(workouts.userId, userId))
      .orderBy(desc(workouts.workoutDate)),
    db
      .select()
      .from(exerciseLogs)
      .where(eq(exerciseLogs.userId, userId))
      .orderBy(asc(exerciseLogs.position)),
  ]);

  const [
    recipeRows,
    mealPlanRows,
    groceryRows,
    routineRows,
    routineStepRows,
    routineStepLogRows,
    journalRows,
  ] = await Promise.all([
    db
      .select()
      .from(recipes)
      .where(eq(recipes.userId, userId))
      .orderBy(desc(recipes.updatedAt)),
    db
      .select()
      .from(mealPlans)
      .where(eq(mealPlans.userId, userId))
      .orderBy(desc(mealPlans.planDate)),
    db
      .select()
      .from(groceryItems)
      .where(eq(groceryItems.userId, userId))
      .orderBy(desc(groceryItems.createdAt)),
    db
      .select()
      .from(routines)
      .where(eq(routines.userId, userId))
      .orderBy(asc(routines.position)),
    db
      .select()
      .from(routineSteps)
      .where(eq(routineSteps.userId, userId))
      .orderBy(asc(routineSteps.position)),
    db
      .select()
      .from(routineStepLogs)
      .where(eq(routineStepLogs.userId, userId))
      .orderBy(desc(routineStepLogs.logDate)),
    db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, userId))
      .orderBy(desc(journalEntries.entryDate)),
  ]);

  return {
    schemaVersion: "life-os-v1",
    exportedAtUtc: nowUTC().toISOString(),
    exportedDateIST: getISTDateKey(),
    timezone: IST_TIMEZONE,
    owner: userRows[0] ?? null,
    modules: {
      projects: projectRows,
      tasks: taskRows,
      timeBlocks: timeBlockRows,
      goals: goalRows,
      goalMilestones: milestoneRows,
      habits: habitRows,
      habitLogs: habitLogRows,
      finance: {
        transactions: txRows,
        budgets: budgetRows,
        subscriptions: subRows,
        savingsGoals: savingsRows,
      },
      fitness: {
        dailyHealthMetrics: healthRows,
        workouts: workoutRows,
        exerciseLogs: exerciseRows,
      },
      meals: {
        recipes: recipeRows,
        mealPlans: mealPlanRows,
        groceryItems: groceryRows,
      },
      routines: {
        routines: routineRows,
        steps: routineStepRows,
        stepLogs: routineStepLogRows,
      },
      journal: journalRows,
    },
  };
}
