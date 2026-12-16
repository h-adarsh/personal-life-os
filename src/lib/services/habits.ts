import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { goals } from "@/db/schema/goals";
import {
  habitLogs,
  habits,
  type HabitCategory,
  type HabitFrequency,
  type HabitLogRecord,
  type HabitRecord,
} from "@/db/schema/habits";
import {
  addDaysToISTDateKey,
  addMonthsToMonthKey,
  getISTDateKey,
  getISTMonthKey,
  getISTWeekKey,
  getLastNDatesIST,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import { recalculateGoalProgress } from "@/lib/services/goals";

export interface HabitLogDTO {
  logDate: string;
  completedCount: number;
  isCompleted: boolean;
}

export interface HabitMetrics {
  currentStreak: number;
  bestStreak: number;
  rate7d: number;
  consistency30d: number;
}

export interface HabitDTO {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  title: string;
  description: string | null;
  category: HabitCategory;
  frequency: HabitFrequency;
  targetCount: number;
  unit: string | null;
  isArchived: boolean;
  position: number;
  todayCount: number;
  todayCompleted: boolean;
  metrics: HabitMetrics;
  recentLogs: Record<string, HabitLogDTO>;
  createdAt: string;
  updatedAt: string;
}

export function computeHabitMetrics(
  frequency: HabitFrequency,
  completedDateKeys: string[],
  todayKey: string = getISTDateKey(),
): HabitMetrics {
  const uniqueDates = Array.from(new Set(completedDateKeys)).sort();
  const dateSet = new Set(uniqueDates);

  // 7-day and 30-day windows in IST
  const last7 = getLastNDatesIST(7, todayKey);
  const last30 = getLastNDatesIST(30, todayKey);

  if (frequency === "DAILY") {
    const yesterdayKey = addDaysToISTDateKey(todayKey, -1);
    let currentStreak = 0;
    let cursor = dateSet.has(todayKey)
      ? todayKey
      : dateSet.has(yesterdayKey)
        ? yesterdayKey
        : null;

    while (cursor && dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToISTDateKey(cursor, -1);
    }

    let bestStreak = 0;
    let run = 0;
    let prevDate: string | null = null;
    for (const dateKey of uniqueDates) {
      if (prevDate && addDaysToISTDateKey(prevDate, 1) === dateKey) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevDate = dateKey;
    }

    const done7 = last7.filter((d) => dateSet.has(d)).length;
    const done30 = last30.filter((d) => dateSet.has(d)).length;

    return {
      currentStreak,
      bestStreak,
      rate7d: Math.round((done7 / 7) * 100),
      consistency30d: Math.round((done30 / 30) * 100),
    };
  }

  if (frequency === "WEEKLY") {
    const weekSet = new Set(uniqueDates.map((d) => getISTWeekKey(d)));
    const sortedWeeks = Array.from(weekSet).sort();
    const thisWeek = getISTWeekKey(todayKey);
    const lastWeek = addDaysToISTDateKey(thisWeek, -7);

    let currentStreak = 0;
    let cursor = weekSet.has(thisWeek)
      ? thisWeek
      : weekSet.has(lastWeek)
        ? lastWeek
        : null;

    while (cursor && weekSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToISTDateKey(cursor, -7);
    }

    let bestStreak = 0;
    let run = 0;
    let prevWeek: string | null = null;
    for (const weekKey of sortedWeeks) {
      if (prevWeek && addDaysToISTDateKey(prevWeek, 7) === weekKey) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevWeek = weekKey;
    }

    const last4Weeks = [
      thisWeek,
      addDaysToISTDateKey(thisWeek, -7),
      addDaysToISTDateKey(thisWeek, -14),
      addDaysToISTDateKey(thisWeek, -21),
    ];
    const doneIn7d = last7.some((d) => dateSet.has(d)) ? 100 : 0;
    const weeksDone = last4Weeks.filter((w) => weekSet.has(w)).length;

    return {
      currentStreak,
      bestStreak,
      rate7d: doneIn7d,
      consistency30d: Math.round((weeksDone / 4) * 100),
    };
  }

  // MONTHLY
  const monthSet = new Set(uniqueDates.map((d) => getISTMonthKey(d)));
  const sortedMonths = Array.from(monthSet).sort();
  const thisMonth = getISTMonthKey(todayKey);
  const lastMonth = addMonthsToMonthKey(thisMonth, -1);

  let currentStreak = 0;
  let cursor = monthSet.has(thisMonth)
    ? thisMonth
    : monthSet.has(lastMonth)
      ? lastMonth
      : null;

  while (cursor && monthSet.has(cursor)) {
    currentStreak += 1;
    cursor = addMonthsToMonthKey(cursor, -1);
  }

  let bestStreak = 0;
  let run = 0;
  let prevMonth: string | null = null;
  for (const monthKey of sortedMonths) {
    if (prevMonth && addMonthsToMonthKey(prevMonth, 1) === monthKey) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevMonth = monthKey;
  }

  const doneIn7d = last7.some((d) => dateSet.has(d)) ? 100 : 0;
  const doneIn30d = monthSet.has(thisMonth) || last30.some((d) => dateSet.has(d))
    ? 100
    : 0;

  return {
    currentStreak,
    bestStreak,
    rate7d: doneIn7d,
    consistency30d: doneIn30d,
  };
}

function serializeHabit(
  habit: HabitRecord,
  goalTitle: string | null,
  logs: HabitLogRecord[],
  todayKey: string,
): HabitDTO {
  const recentLogs: Record<string, HabitLogDTO> = {};
  const completedDates: string[] = [];

  for (const log of logs) {
    recentLogs[log.logDate] = {
      logDate: log.logDate,
      completedCount: log.completedCount,
      isCompleted: log.isCompleted,
    };
    if (log.isCompleted) {
      completedDates.push(log.logDate);
    }
  }

  const todayLog = recentLogs[todayKey];

  return {
    id: habit.id,
    goalId: habit.goalId ?? null,
    goalTitle,
    title: habit.title,
    description: habit.description ?? null,
    category: habit.category,
    frequency: habit.frequency,
    targetCount: habit.targetCount,
    unit: habit.unit ?? null,
    isArchived: habit.isArchived,
    position: habit.position,
    todayCount: todayLog?.completedCount ?? 0,
    todayCompleted: todayLog?.isCompleted ?? false,
    metrics: computeHabitMetrics(habit.frequency, completedDates, todayKey),
    recentLogs,
    createdAt: habit.createdAt.toISOString(),
    updatedAt: habit.updatedAt.toISOString(),
  };
}

export async function listHabitsForUser(
  userId: string,
  options?: { includeArchived?: boolean; windowDays?: number },
): Promise<HabitDTO[]> {
  const todayKey = getISTDateKey();
  const windowDays = options?.windowDays ?? 90;
  const windowStartKey = addDaysToISTDateKey(todayKey, -(windowDays - 1));
  const includeArchived = options?.includeArchived ?? true;

  const habitWhere = includeArchived
    ? eq(habits.userId, userId)
    : and(eq(habits.userId, userId), eq(habits.isArchived, false));

  const [habitRows, logRows] = await Promise.all([
    db
      .select({
        habit: habits,
        goalTitle: goals.title,
      })
      .from(habits)
      .leftJoin(goals, eq(habits.goalId, goals.id))
      .where(habitWhere)
      .orderBy(asc(habits.isArchived), asc(habits.position), desc(habits.createdAt)),
    db
      .select()
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, userId),
          gte(habitLogs.logDate, windowStartKey),
          lte(habitLogs.logDate, todayKey),
        ),
      ),
  ]);

  const logsByHabit = new Map<string, HabitLogRecord[]>();
  for (const log of logRows) {
    const list = logsByHabit.get(log.habitId) ?? [];
    list.push(log);
    logsByHabit.set(log.habitId, list);
  }

  return habitRows.map(({ habit, goalTitle }) =>
    serializeHabit(
      habit,
      goalTitle ?? null,
      logsByHabit.get(habit.id) ?? [],
      todayKey,
    ),
  );
}

export interface CreateHabitInput {
  title: string;
  description?: string | null;
  goalId?: string | null;
  category?: HabitCategory;
  frequency?: HabitFrequency;
  targetCount?: number;
  unit?: string | null;
  position?: number;
}

export async function createHabitForUser(
  userId: string,
  input: CreateHabitInput,
): Promise<HabitDTO> {
  let goalTitle: string | null = null;
  if (input.goalId) {
    const [goal] = await db
      .select({ id: goals.id, title: goals.title })
      .from(goals)
      .where(and(eq(goals.id, input.goalId), eq(goals.userId, userId)));
    if (!goal) {
      throw new DomainError("Selected goal was not found.", 404);
    }
    goalTitle = goal.title;
  }

  const outcome = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(habits)
      .values({
        userId,
        goalId: input.goalId ?? null,
        title: input.title,
        description: input.description ?? null,
        category: input.category ?? "HEALTH",
        frequency: input.frequency ?? "DAILY",
        targetCount: input.targetCount ?? 1,
        unit: input.unit ?? null,
        position: input.position ?? 0,
      })
      .returning();

    if (!created) {
      throw new DomainError("Failed to create habit.", 500);
    }

    if (created.goalId) {
      await recalculateGoalProgress(tx, userId, created.goalId);
    }

    return created;
  });

  return serializeHabit(outcome, goalTitle, [], getISTDateKey());
}

export interface UpdateHabitInput {
  title?: string;
  description?: string | null;
  goalId?: string | null;
  category?: HabitCategory;
  frequency?: HabitFrequency;
  targetCount?: number;
  unit?: string | null;
  isArchived?: boolean;
  position?: number;
}

export async function updateHabitForUser(
  userId: string,
  habitId: string,
  patch: UpdateHabitInput,
): Promise<HabitDTO> {
  if (patch.goalId) {
    const [goal] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, patch.goalId), eq(goals.userId, userId)));
    if (!goal) {
      throw new DomainError("Selected goal was not found.", 404);
    }
  }

  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
    if (!existing) {
      throw new DomainError("Habit not found.", 404);
    }

    const [updated] = await tx
      .update(habits)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description }
          : {}),
        ...(patch.goalId !== undefined ? { goalId: patch.goalId } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.frequency !== undefined ? { frequency: patch.frequency } : {}),
        ...(patch.targetCount !== undefined
          ? { targetCount: patch.targetCount }
          : {}),
        ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
        ...(patch.isArchived !== undefined
          ? { isArchived: patch.isArchived }
          : {}),
        ...(patch.position !== undefined ? { position: patch.position } : {}),
      })
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .returning();

    if (!updated) {
      throw new DomainError("Habit not found.", 404);
    }

    let newlyCompletedGoalId: string | null = null;
    if (existing.goalId && existing.goalId !== updated.goalId) {
      await recalculateGoalProgress(tx, userId, existing.goalId);
    }
    if (updated.goalId) {
      const recalc = await recalculateGoalProgress(tx, userId, updated.goalId);
      if (recalc?.newlyCompleted) newlyCompletedGoalId = updated.goalId;
    }

    return { updated, newlyCompletedGoalId };
  });

  if (outcome.newlyCompletedGoalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.newlyCompletedGoalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listHabitsForUser(userId);
  const found = all.find((h) => h.id === habitId);
  if (!found) {
    throw new DomainError("Habit not found.", 404);
  }
  return found;
}

export async function deleteHabitForUser(
  userId: string,
  habitId: string,
): Promise<string> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: habits.id, goalId: habits.goalId })
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
    if (!existing) {
      throw new DomainError("Habit not found.", 404);
    }

    await tx
      .delete(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));

    if (existing.goalId) {
      await recalculateGoalProgress(tx, userId, existing.goalId);
    }
  });

  return habitId;
}

export async function toggleHabitLogForUser(
  userId: string,
  habitId: string,
  input: {
    logDate: string;
    completedCount?: number;
    isCompleted?: boolean;
    delta?: number;
  },
): Promise<HabitDTO> {
  const outcome = await db.transaction(async (tx) => {
    const [habit] = await tx
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));

    if (!habit) {
      throw new DomainError("Habit not found.", 404);
    }

    const [existingLog] = await tx
      .select()
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.habitId, habitId),
          eq(habitLogs.logDate, input.logDate),
        ),
      );

    let nextCount: number;
    if (input.delta !== undefined) {
      nextCount = Math.max(0, (existingLog?.completedCount ?? 0) + input.delta);
    } else if (input.completedCount !== undefined) {
      nextCount = Math.max(0, input.completedCount);
    } else if (input.isCompleted !== undefined) {
      nextCount = input.isCompleted ? habit.targetCount : 0;
    } else {
      const currentlyDone = existingLog?.isCompleted ?? false;
      nextCount = currentlyDone ? 0 : habit.targetCount;
    }

    const nextCompleted = nextCount >= habit.targetCount;

    await tx
      .insert(habitLogs)
      .values({
        habitId,
        userId,
        logDate: input.logDate,
        completedCount: nextCount,
        isCompleted: nextCompleted,
      })
      .onConflictDoUpdate({
        target: [habitLogs.habitId, habitLogs.logDate],
        set: {
          completedCount: nextCount,
          isCompleted: nextCompleted,
          updatedAt: nowUTC(),
        },
      });

    let newlyCompletedGoalId: string | null = null;
    if (habit.goalId) {
      const recalc = await recalculateGoalProgress(tx, userId, habit.goalId);
      if (recalc?.newlyCompleted) {
        newlyCompletedGoalId = habit.goalId;
      }
    }

    return {
      habitId,
      logDate: input.logDate,
      nextCompleted,
      newlyCompletedGoalId,
    };
  });

  await eventBus.emit("HABIT_LOGGED", {
    habitId: outcome.habitId,
    dateKey: outcome.logDate,
    completed: outcome.nextCompleted,
    loggedAtUtc: nowUTC().toISOString(),
  });

  if (outcome.newlyCompletedGoalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.newlyCompletedGoalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listHabitsForUser(userId);
  const found = all.find((h) => h.id === habitId);
  if (!found) {
    throw new DomainError("Habit not found.", 404);
  }
  return found;
}
