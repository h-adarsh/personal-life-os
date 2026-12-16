import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { habitLogs, habits } from "@/db/schema/habits";
import { timeBlocks } from "@/db/schema/planner";
import {
  routines,
  routineStepLogs,
  routineSteps,
  type RoutineRecord,
  type RoutineStepRecord,
  type RoutineType,
} from "@/db/schema/routines";
import {
  addDaysToISTDateKey,
  getISTDateKey,
  getLastNDatesIST,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import { recalculateGoalProgress } from "@/lib/services/goals";

export interface RoutineStepDTO {
  id: string;
  routineId: string;
  title: string;
  durationMinutes: number | null;
  position: number;
  isCompleted: boolean;
}

export interface RoutineConsistencyDot {
  dateKey: string;
  completedCount: number;
  totalSteps: number;
  isComplete: boolean;
}

export interface RoutineDTO {
  id: string;
  habitId: string | null;
  habitTitle: string | null;
  timeBlockId: string | null;
  timeBlockTitle: string | null;
  title: string;
  routineType: RoutineType;
  targetTime: string | null;
  isActive: boolean;
  position: number;
  steps: RoutineStepDTO[];
  completedStepsCount: number;
  totalStepsCount: number;
  isFullyCompleted: boolean;
  totalDurationMinutes: number;
  consistency7d: RoutineConsistencyDot[];
}

export interface RoutineHabitOption {
  id: string;
  title: string;
  category: string;
}

export interface RoutineTimeBlockOption {
  id: string;
  title: string;
  startMinute: number;
}

export interface RoutinesDayData {
  dateKey: string;
  todayKey: string;
  routines: RoutineDTO[];
  habitOptions: RoutineHabitOption[];
  timeBlockOptions: RoutineTimeBlockOption[];
  summary: {
    activeCount: number;
    completedRoutinesCount: number;
    completedStepsCount: number;
    totalStepsCount: number;
  };
}

function toEventPeriod(
  routineType: RoutineType,
): "morning" | "evening" | "custom" {
  if (routineType === "MORNING") return "morning";
  if (routineType === "NIGHT") return "evening";
  return "custom";
}

function matchesAutoRoutineHabit(
  routine: RoutineRecord,
  habit: { title: string; category: string },
): boolean {
  const lowerTitle = habit.title.toLowerCase();
  if (routine.routineType === "MORNING" && /\bmorning\b/.test(lowerTitle)) {
    return true;
  }
  if (
    routine.routineType === "NIGHT" &&
    /\b(night|evening|sleep|bedtime)\b/.test(lowerTitle)
  ) {
    return true;
  }
  if (
    routine.routineType === "SKINCARE" &&
    /\b(skin|skincare|face|personal care)\b/.test(lowerTitle)
  ) {
    return true;
  }
  if (
    habit.category === "PERSONAL_CARE" &&
    routine.title.toLowerCase().includes(lowerTitle)
  ) {
    return true;
  }
  return false;
}

function serializeRoutine(
  row: RoutineRecord,
  steps: RoutineStepRecord[],
  dateKey: string,
  last7Dates: string[],
  logLookup: Map<string, boolean>,
  habitTitle: string | null,
  timeBlockTitle: string | null,
): RoutineDTO {
  const serializedSteps: RoutineStepDTO[] = steps.map((step) => ({
    id: step.id,
    routineId: row.id,
    title: step.title,
    durationMinutes: step.durationMinutes ?? null,
    position: step.position,
    isCompleted: logLookup.get(`${step.id}:${dateKey}`) === true,
  }));

  const completedStepsCount = serializedSteps.filter(
    (s) => s.isCompleted,
  ).length;
  const totalStepsCount = serializedSteps.length;
  const isFullyCompleted =
    totalStepsCount > 0 && completedStepsCount === totalStepsCount;

  const totalDurationMinutes = serializedSteps.reduce(
    (sum, s) => sum + (s.durationMinutes ?? 0),
    0,
  );

  const consistency7d: RoutineConsistencyDot[] = last7Dates.map((dKey) => {
    const done = steps.filter(
      (step) => logLookup.get(`${step.id}:${dKey}`) === true,
    ).length;
    return {
      dateKey: dKey,
      completedCount: done,
      totalSteps: totalStepsCount,
      isComplete: totalStepsCount > 0 && done === totalStepsCount,
    };
  });

  return {
    id: row.id,
    habitId: row.habitId ?? null,
    habitTitle,
    timeBlockId: row.timeBlockId ?? null,
    timeBlockTitle,
    title: row.title,
    routineType: row.routineType,
    targetTime: row.targetTime ?? null,
    isActive: row.isActive,
    position: row.position,
    steps: serializedSteps,
    completedStepsCount,
    totalStepsCount,
    isFullyCompleted,
    totalDurationMinutes,
    consistency7d,
  };
}

export async function getRoutinesDayData(
  userId: string,
  dateKey: string = getISTDateKey(),
): Promise<RoutinesDayData> {
  const todayKey = getISTDateKey();
  const last7Dates = getLastNDatesIST(7, dateKey);
  const windowStartKey = last7Dates[0] ?? addDaysToISTDateKey(dateKey, -6);

  const [routineRows, stepRows, logRows, habitRows, dayBlocks] =
    await Promise.all([
      db
        .select()
        .from(routines)
        .where(eq(routines.userId, userId))
        .orderBy(asc(routines.position), asc(routines.createdAt)),
      db
        .select()
        .from(routineSteps)
        .where(eq(routineSteps.userId, userId))
        .orderBy(asc(routineSteps.position)),
      db
        .select()
        .from(routineStepLogs)
        .where(
          and(
            eq(routineStepLogs.userId, userId),
            gte(routineStepLogs.logDate, windowStartKey),
            lte(routineStepLogs.logDate, dateKey),
          ),
        ),
      db
        .select({
          id: habits.id,
          title: habits.title,
          category: habits.category,
        })
        .from(habits)
        .where(and(eq(habits.userId, userId), eq(habits.isArchived, false)))
        .orderBy(asc(habits.position), asc(habits.createdAt)),
      db
        .select({
          id: timeBlocks.id,
          title: timeBlocks.title,
          startMinute: timeBlocks.startMinute,
        })
        .from(timeBlocks)
        .where(
          and(
            eq(timeBlocks.userId, userId),
            eq(timeBlocks.blockDate, dateKey),
          ),
        )
        .orderBy(asc(timeBlocks.startMinute)),
    ]);

  // Also resolve any timeBlock titles for routines linked to another day's block
  const blockTitleMap = new Map(dayBlocks.map((b) => [b.id, b.title]));
  const missingBlockIds = routineRows
    .map((r) => r.timeBlockId)
    .filter((id): id is string => Boolean(id && !blockTitleMap.has(id)));
  if (missingBlockIds.length > 0) {
    const extraBlocks = await db
      .select({ id: timeBlocks.id, title: timeBlocks.title })
      .from(timeBlocks)
      .where(
        and(
          eq(timeBlocks.userId, userId),
          inArray(timeBlocks.id, missingBlockIds),
        ),
      );
    for (const eb of extraBlocks) {
      blockTitleMap.set(eb.id, eb.title);
    }
  }

  const habitTitleMap = new Map(habitRows.map((h) => [h.id, h.title]));
  const stepsByRoutine = new Map<string, RoutineStepRecord[]>();
  for (const step of stepRows) {
    const list = stepsByRoutine.get(step.routineId) ?? [];
    list.push(step);
    stepsByRoutine.set(step.routineId, list);
  }

  const logLookup = new Map<string, boolean>();
  for (const log of logRows) {
    logLookup.set(`${log.stepId}:${log.logDate}`, log.isCompleted);
  }

  const serializedRoutines = routineRows.map((row) =>
    serializeRoutine(
      row,
      stepsByRoutine.get(row.id) ?? [],
      dateKey,
      last7Dates,
      logLookup,
      row.habitId ? (habitTitleMap.get(row.habitId) ?? null) : null,
      row.timeBlockId ? (blockTitleMap.get(row.timeBlockId) ?? null) : null,
    ),
  );

  const activeRoutines = serializedRoutines.filter((r) => r.isActive);
  const completedRoutinesCount = activeRoutines.filter(
    (r) => r.isFullyCompleted,
  ).length;
  const completedStepsCount = activeRoutines.reduce(
    (sum, r) => sum + r.completedStepsCount,
    0,
  );
  const totalStepsCount = activeRoutines.reduce(
    (sum, r) => sum + r.totalStepsCount,
    0,
  );

  return {
    dateKey,
    todayKey,
    routines: serializedRoutines,
    habitOptions: habitRows,
    timeBlockOptions: dayBlocks,
    summary: {
      activeCount: activeRoutines.length,
      completedRoutinesCount,
      completedStepsCount,
      totalStepsCount,
    },
  };
}

export async function createRoutineForUser(
  userId: string,
  input: {
    title: string;
    routineType?: RoutineType;
    targetTime?: string | null;
    habitId?: string | null;
    timeBlockId?: string | null;
    isActive?: boolean;
    steps: Array<{ title: string; durationMinutes?: number | null }>;
  },
): Promise<RoutineDTO> {
  if (input.habitId) {
    const [h] = await db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.id, input.habitId), eq(habits.userId, userId)));
    if (!h) throw new DomainError("Linked habit not found.", 404);
  }
  if (input.timeBlockId) {
    const [tb] = await db
      .select({ id: timeBlocks.id })
      .from(timeBlocks)
      .where(
        and(eq(timeBlocks.id, input.timeBlockId), eq(timeBlocks.userId, userId)),
      );
    if (!tb) throw new DomainError("Linked time block not found.", 404);
  }

  const todayKey = getISTDateKey();
  const last7Dates = getLastNDatesIST(7, todayKey);

  const outcome = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: routines.id })
      .from(routines)
      .where(eq(routines.userId, userId));

    const [created] = await tx
      .insert(routines)
      .values({
        userId,
        title: input.title,
        routineType: input.routineType ?? "MORNING",
        targetTime: input.targetTime ?? null,
        habitId: input.habitId ?? null,
        timeBlockId: input.timeBlockId ?? null,
        isActive: input.isActive ?? true,
        position: existing.length,
      })
      .returning();

    if (!created) throw new DomainError("Failed to create routine.", 500);

    const insertedSteps = await tx
      .insert(routineSteps)
      .values(
        input.steps.map((step, idx) => ({
          routineId: created.id,
          userId,
          title: step.title,
          durationMinutes: step.durationMinutes ?? null,
          position: idx,
        })),
      )
      .returning();

    const [habitRow, blockRow] = await Promise.all([
      created.habitId
        ? tx
            .select({ title: habits.title })
            .from(habits)
            .where(eq(habits.id, created.habitId))
        : Promise.resolve([]),
      created.timeBlockId
        ? tx
            .select({ title: timeBlocks.title })
            .from(timeBlocks)
            .where(eq(timeBlocks.id, created.timeBlockId))
        : Promise.resolve([]),
    ]);

    return {
      created,
      insertedSteps,
      habitTitle: habitRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
    };
  });

  return serializeRoutine(
    outcome.created,
    outcome.insertedSteps,
    todayKey,
    last7Dates,
    new Map(),
    outcome.habitTitle,
    outcome.timeBlockTitle,
  );
}

export async function updateRoutineForUser(
  userId: string,
  routineId: string,
  patch: Partial<{
    title: string;
    routineType: RoutineType;
    targetTime: string | null;
    habitId: string | null;
    timeBlockId: string | null;
    isActive: boolean;
    steps: Array<{
      id?: string;
      title: string;
      durationMinutes?: number | null;
    }>;
  }>,
  dateKey: string = getISTDateKey(),
): Promise<RoutineDTO> {
  if (patch.habitId) {
    const [h] = await db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.id, patch.habitId), eq(habits.userId, userId)));
    if (!h) throw new DomainError("Linked habit not found.", 404);
  }
  if (patch.timeBlockId) {
    const [tb] = await db
      .select({ id: timeBlocks.id })
      .from(timeBlocks)
      .where(
        and(eq(timeBlocks.id, patch.timeBlockId), eq(timeBlocks.userId, userId)),
      );
    if (!tb) throw new DomainError("Linked time block not found.", 404);
  }

  const last7Dates = getLastNDatesIST(7, dateKey);
  const windowStartKey = last7Dates[0] ?? addDaysToISTDateKey(dateKey, -6);

  const outcome = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(routines)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.routineType !== undefined
          ? { routineType: patch.routineType }
          : {}),
        ...(patch.targetTime !== undefined
          ? { targetTime: patch.targetTime }
          : {}),
        ...(patch.habitId !== undefined ? { habitId: patch.habitId } : {}),
        ...(patch.timeBlockId !== undefined
          ? { timeBlockId: patch.timeBlockId }
          : {}),
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
      })
      .where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
      .returning();

    if (!updated) throw new DomainError("Routine not found.", 404);

    if (patch.steps !== undefined) {
      const existingSteps = await tx
        .select()
        .from(routineSteps)
        .where(
          and(
            eq(routineSteps.routineId, routineId),
            eq(routineSteps.userId, userId),
          ),
        );

      const existingIds = new Set(existingSteps.map((s) => s.id));
      const keepIds = new Set<string>();

      for (let idx = 0; idx < patch.steps.length; idx++) {
        const step = patch.steps[idx];
        if (!step) continue;
        if (step.id && existingIds.has(step.id)) {
          keepIds.add(step.id);
          await tx
            .update(routineSteps)
            .set({
              title: step.title,
              durationMinutes: step.durationMinutes ?? null,
              position: idx,
            })
            .where(
              and(
                eq(routineSteps.id, step.id),
                eq(routineSteps.userId, userId),
              ),
            );
        } else {
          const [inserted] = await tx
            .insert(routineSteps)
            .values({
              routineId,
              userId,
              title: step.title,
              durationMinutes: step.durationMinutes ?? null,
              position: idx,
            })
            .returning({ id: routineSteps.id });
          if (inserted) keepIds.add(inserted.id);
        }
      }

      const toDelete = existingSteps
        .map((s) => s.id)
        .filter((id) => !keepIds.has(id));
      if (toDelete.length > 0) {
        await tx
          .delete(routineSteps)
          .where(
            and(
              eq(routineSteps.userId, userId),
              inArray(routineSteps.id, toDelete),
            ),
          );
      }
    }

    const [stepRows, logRows, habitRow, blockRow] = await Promise.all([
      tx
        .select()
        .from(routineSteps)
        .where(eq(routineSteps.routineId, routineId))
        .orderBy(asc(routineSteps.position)),
      tx
        .select()
        .from(routineStepLogs)
        .where(
          and(
            eq(routineStepLogs.routineId, routineId),
            eq(routineStepLogs.userId, userId),
            gte(routineStepLogs.logDate, windowStartKey),
            lte(routineStepLogs.logDate, dateKey),
          ),
        ),
      updated.habitId
        ? tx
            .select({ title: habits.title })
            .from(habits)
            .where(eq(habits.id, updated.habitId))
        : Promise.resolve([]),
      updated.timeBlockId
        ? tx
            .select({ title: timeBlocks.title })
            .from(timeBlocks)
            .where(eq(timeBlocks.id, updated.timeBlockId))
        : Promise.resolve([]),
    ]);

    const logLookup = new Map<string, boolean>();
    for (const log of logRows) {
      logLookup.set(`${log.stepId}:${log.logDate}`, log.isCompleted);
    }

    return {
      updated,
      stepRows,
      logLookup,
      habitTitle: habitRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
    };
  });

  return serializeRoutine(
    outcome.updated,
    outcome.stepRows,
    dateKey,
    last7Dates,
    outcome.logLookup,
    outcome.habitTitle,
    outcome.timeBlockTitle,
  );
}

export async function deleteRoutineForUser(
  userId: string,
  routineId: string,
): Promise<string> {
  const [deleted] = await db
    .delete(routines)
    .where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
    .returning({ id: routines.id });

  if (!deleted) throw new DomainError("Routine not found.", 404);
  return deleted.id;
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

async function syncRoutineCompletionCascade(
  executor: DbExecutor,
  userId: string,
  routine: RoutineRecord,
  logDate: string,
  nowFullyCompleted: boolean,
): Promise<{
  syncedHabitTitle: string | null;
  syncedHabitId: string | null;
  syncedTimeBlockTitle: string | null;
  newlyCompletedGoalIds: string[];
}> {
  const newlyCompletedGoalIds: string[] = [];
  let syncedHabitId: string | null = null;
  let syncedHabitTitle: string | null = null;
  let syncedTimeBlockTitle: string | null = null;

  // 1. Resolve target habit (linked habitId or active daily PERSONAL_CARE/keyword match)
  let targetHabit: {
    id: string;
    title: string;
    targetCount: number;
    goalId: string | null;
  } | null = null;

  if (routine.habitId) {
    const [linked] = await executor
      .select({
        id: habits.id,
        title: habits.title,
        targetCount: habits.targetCount,
        goalId: habits.goalId,
      })
      .from(habits)
      .where(and(eq(habits.id, routine.habitId), eq(habits.userId, userId)));
    if (linked) targetHabit = linked;
  } else {
    const activeHabits = await executor
      .select({
        id: habits.id,
        title: habits.title,
        category: habits.category,
        targetCount: habits.targetCount,
        goalId: habits.goalId,
      })
      .from(habits)
      .where(
        and(
          eq(habits.userId, userId),
          eq(habits.isArchived, false),
          eq(habits.frequency, "DAILY"),
        ),
      );
    const matched = activeHabits.find((h) =>
      matchesAutoRoutineHabit(routine, h),
    );
    if (matched) targetHabit = matched;
  }

  if (targetHabit) {
    if (nowFullyCompleted) {
      await executor
        .insert(habitLogs)
        .values({
          habitId: targetHabit.id,
          userId,
          logDate,
          completedCount: targetHabit.targetCount,
          isCompleted: true,
        })
        .onConflictDoUpdate({
          target: [habitLogs.habitId, habitLogs.logDate],
          set: {
            completedCount: targetHabit.targetCount,
            isCompleted: true,
            updatedAt: nowUTC(),
          },
        });
    } else {
      await executor
        .insert(habitLogs)
        .values({
          habitId: targetHabit.id,
          userId,
          logDate,
          completedCount: 0,
          isCompleted: false,
        })
        .onConflictDoUpdate({
          target: [habitLogs.habitId, habitLogs.logDate],
          set: {
            completedCount: 0,
            isCompleted: false,
            updatedAt: nowUTC(),
          },
        });
    }

    syncedHabitId = targetHabit.id;
    syncedHabitTitle = targetHabit.title;

    if (targetHabit.goalId) {
      const recalc = await recalculateGoalProgress(
        executor,
        userId,
        targetHabit.goalId,
      );
      if (recalc?.newlyCompleted) {
        newlyCompletedGoalIds.push(targetHabit.goalId);
      }
    }
  }

  // 2. Sync linked timeBlockId if set
  if (routine.timeBlockId) {
    const [tb] = await executor
      .update(timeBlocks)
      .set({
        status: nowFullyCompleted ? "COMPLETED" : "PENDING",
      })
      .where(
        and(
          eq(timeBlocks.id, routine.timeBlockId),
          eq(timeBlocks.userId, userId),
        ),
      )
      .returning({ title: timeBlocks.title });
    if (tb) syncedTimeBlockTitle = tb.title;
  }

  return {
    syncedHabitTitle,
    syncedHabitId,
    syncedTimeBlockTitle,
    newlyCompletedGoalIds,
  };
}

export async function toggleRoutineStepForUser(
  userId: string,
  input: {
    routineId: string;
    stepId: string;
    logDate: string;
    isCompleted: boolean;
  },
): Promise<{
  routine: RoutineDTO;
  syncedHabitTitle: string | null;
  syncedTimeBlockTitle: string | null;
}> {
  const last7Dates = getLastNDatesIST(7, input.logDate);
  const windowStartKey = last7Dates[0] ?? addDaysToISTDateKey(input.logDate, -6);

  const outcome = await db.transaction(async (tx) => {
    const [routine] = await tx
      .select()
      .from(routines)
      .where(and(eq(routines.id, input.routineId), eq(routines.userId, userId)));
    if (!routine) throw new DomainError("Routine not found.", 404);

    const stepRows = await tx
      .select()
      .from(routineSteps)
      .where(
        and(
          eq(routineSteps.routineId, routine.id),
          eq(routineSteps.userId, userId),
        ),
      )
      .orderBy(asc(routineSteps.position));

    const targetStep = stepRows.find((s) => s.id === input.stepId);
    if (!targetStep) throw new DomainError("Routine step not found.", 404);

    const previousLogs = await tx
      .select()
      .from(routineStepLogs)
      .where(
        and(
          eq(routineStepLogs.routineId, routine.id),
          eq(routineStepLogs.userId, userId),
          eq(routineStepLogs.logDate, input.logDate),
        ),
      );
    const wasCompletedCount = stepRows.filter((step) =>
      previousLogs.some((l) => l.stepId === step.id && l.isCompleted),
    ).length;
    const wasFullyCompleted =
      stepRows.length > 0 && wasCompletedCount === stepRows.length;

    await tx
      .insert(routineStepLogs)
      .values({
        routineId: routine.id,
        stepId: targetStep.id,
        userId,
        logDate: input.logDate,
        isCompleted: input.isCompleted,
        completedAt: nowUTC(),
      })
      .onConflictDoUpdate({
        target: [routineStepLogs.stepId, routineStepLogs.logDate],
        set: {
          isCompleted: input.isCompleted,
          completedAt: nowUTC(),
        },
      });

    const [windowLogs, habitRow, blockRow] = await Promise.all([
      tx
        .select()
        .from(routineStepLogs)
        .where(
          and(
            eq(routineStepLogs.routineId, routine.id),
            eq(routineStepLogs.userId, userId),
            gte(routineStepLogs.logDate, windowStartKey),
            lte(routineStepLogs.logDate, input.logDate),
          ),
        ),
      routine.habitId
        ? tx
            .select({ title: habits.title })
            .from(habits)
            .where(eq(habits.id, routine.habitId))
        : Promise.resolve([]),
      routine.timeBlockId
        ? tx
            .select({ title: timeBlocks.title })
            .from(timeBlocks)
            .where(eq(timeBlocks.id, routine.timeBlockId))
        : Promise.resolve([]),
    ]);

    const logLookup = new Map<string, boolean>();
    for (const log of windowLogs) {
      logLookup.set(`${log.stepId}:${log.logDate}`, log.isCompleted);
    }

    const nowCompletedCount = stepRows.filter(
      (step) => logLookup.get(`${step.id}:${input.logDate}`) === true,
    ).length;
    const nowFullyCompleted =
      stepRows.length > 0 && nowCompletedCount === stepRows.length;

    let cascade = {
      syncedHabitTitle: null as string | null,
      syncedHabitId: null as string | null,
      syncedTimeBlockTitle: null as string | null,
      newlyCompletedGoalIds: [] as string[],
    };

    if (wasFullyCompleted !== nowFullyCompleted) {
      cascade = await syncRoutineCompletionCascade(
        tx,
        userId,
        routine,
        input.logDate,
        nowFullyCompleted,
      );
    }

    return {
      routine,
      stepRows,
      logLookup,
      habitTitle: habitRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
      wasFullyCompleted,
      nowFullyCompleted,
      cascade,
    };
  });

  const ts = nowUTC().toISOString();
  if (!outcome.wasFullyCompleted && outcome.nowFullyCompleted) {
    await eventBus.emit("ROUTINE_COMPLETED", {
      routineId: outcome.routine.id,
      period: toEventPeriod(outcome.routine.routineType),
      completedAtUtc: ts,
    });
  }
  if (outcome.cascade.syncedHabitId) {
    await eventBus.emit("HABIT_LOGGED", {
      habitId: outcome.cascade.syncedHabitId,
      dateKey: input.logDate,
      completed: outcome.nowFullyCompleted,
      loggedAtUtc: ts,
    });
  }
  for (const goalId of outcome.cascade.newlyCompletedGoalIds) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: ts,
    });
  }

  return {
    routine: serializeRoutine(
      outcome.routine,
      outcome.stepRows,
      input.logDate,
      last7Dates,
      outcome.logLookup,
      outcome.habitTitle,
      outcome.timeBlockTitle,
    ),
    syncedHabitTitle: outcome.cascade.syncedHabitTitle,
    syncedTimeBlockTitle: outcome.cascade.syncedTimeBlockTitle,
  };
}

export async function completeAllRoutineStepsForUser(
  userId: string,
  input: {
    routineId: string;
    logDate: string;
    isCompleted: boolean;
  },
): Promise<{
  routine: RoutineDTO;
  syncedHabitTitle: string | null;
  syncedTimeBlockTitle: string | null;
}> {
  const last7Dates = getLastNDatesIST(7, input.logDate);
  const windowStartKey = last7Dates[0] ?? addDaysToISTDateKey(input.logDate, -6);

  const outcome = await db.transaction(async (tx) => {
    const [routine] = await tx
      .select()
      .from(routines)
      .where(and(eq(routines.id, input.routineId), eq(routines.userId, userId)));
    if (!routine) throw new DomainError("Routine not found.", 404);

    const stepRows = await tx
      .select()
      .from(routineSteps)
      .where(
        and(
          eq(routineSteps.routineId, routine.id),
          eq(routineSteps.userId, userId),
        ),
      )
      .orderBy(asc(routineSteps.position));

    for (const step of stepRows) {
      await tx
        .insert(routineStepLogs)
        .values({
          routineId: routine.id,
          stepId: step.id,
          userId,
          logDate: input.logDate,
          isCompleted: input.isCompleted,
          completedAt: nowUTC(),
        })
        .onConflictDoUpdate({
          target: [routineStepLogs.stepId, routineStepLogs.logDate],
          set: {
            isCompleted: input.isCompleted,
            completedAt: nowUTC(),
          },
        });
    }

    const nowFullyCompleted = stepRows.length > 0 && input.isCompleted;
    const cascade = await syncRoutineCompletionCascade(
      tx,
      userId,
      routine,
      input.logDate,
      nowFullyCompleted,
    );

    const [windowLogs, habitRow, blockRow] = await Promise.all([
      tx
        .select()
        .from(routineStepLogs)
        .where(
          and(
            eq(routineStepLogs.routineId, routine.id),
            eq(routineStepLogs.userId, userId),
            gte(routineStepLogs.logDate, windowStartKey),
            lte(routineStepLogs.logDate, input.logDate),
          ),
        ),
      routine.habitId
        ? tx
            .select({ title: habits.title })
            .from(habits)
            .where(eq(habits.id, routine.habitId))
        : Promise.resolve([]),
      routine.timeBlockId
        ? tx
            .select({ title: timeBlocks.title })
            .from(timeBlocks)
            .where(eq(timeBlocks.id, routine.timeBlockId))
        : Promise.resolve([]),
    ]);

    const logLookup = new Map<string, boolean>();
    for (const log of windowLogs) {
      logLookup.set(`${log.stepId}:${log.logDate}`, log.isCompleted);
    }

    return {
      routine,
      stepRows,
      logLookup,
      habitTitle: habitRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
      nowFullyCompleted,
      cascade,
    };
  });

  const ts = nowUTC().toISOString();
  if (outcome.nowFullyCompleted) {
    await eventBus.emit("ROUTINE_COMPLETED", {
      routineId: outcome.routine.id,
      period: toEventPeriod(outcome.routine.routineType),
      completedAtUtc: ts,
    });
  }
  if (outcome.cascade.syncedHabitId) {
    await eventBus.emit("HABIT_LOGGED", {
      habitId: outcome.cascade.syncedHabitId,
      dateKey: input.logDate,
      completed: outcome.nowFullyCompleted,
      loggedAtUtc: ts,
    });
  }
  for (const goalId of outcome.cascade.newlyCompletedGoalIds) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: ts,
    });
  }

  return {
    routine: serializeRoutine(
      outcome.routine,
      outcome.stepRows,
      input.logDate,
      last7Dates,
      outcome.logLookup,
      outcome.habitTitle,
      outcome.timeBlockTitle,
    ),
    syncedHabitTitle: outcome.cascade.syncedHabitTitle,
    syncedTimeBlockTitle: outcome.cascade.syncedTimeBlockTitle,
  };
}
