import { and, asc, desc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  goalMilestones,
  goals,
  type GoalAutoTrackMode,
  type GoalCategory,
  type GoalHorizon,
  type GoalMilestoneRecord,
  type GoalRecord,
  type GoalStatus,
} from "@/db/schema/goals";
import { habitLogs, habits } from "@/db/schema/habits";
import { workouts } from "@/db/schema/fitness";
import { tasks } from "@/db/schema/tasks";
import {
  addDaysToISTDateKey,
  getISTDateKey,
  getISTMonthKey,
  getISTWeekKey,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";

export interface GoalMilestoneDTO {
  id: string;
  goalId: string;
  title: string;
  isCompleted: boolean;
  dueDate: string | null;
  position: number;
  completedAt: string | null;
}

export interface GoalLinkedTaskSummary {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
}

export interface GoalLinkedHabitSummary {
  id: string;
  title: string;
  frequency: string;
  completions30d: number;
}

export interface GoalOptionDTO {
  id: string;
  title: string;
  status: GoalStatus;
}

export interface GoalDTO {
  id: string;
  title: string;
  description: string | null;
  category: GoalCategory;
  horizon: GoalHorizon;
  targetValue: number;
  currentValue: number;
  unit: string;
  autoTrackMode: GoalAutoTrackMode;
  targetDate: string | null;
  status: GoalStatus;
  reflectionNotes: string | null;
  progressPercent: number;
  milestones: GoalMilestoneDTO[];
  linkedTasks: GoalLinkedTaskSummary[];
  linkedHabits: GoalLinkedHabitSummary[];
  createdAt: string;
  updatedAt: string;
}

export function serializeMilestone(row: GoalMilestoneRecord): GoalMilestoneDTO {
  return {
    id: row.id,
    goalId: row.goalId,
    title: row.title,
    isCompleted: row.isCompleted,
    dueDate: row.dueDate ?? null,
    position: row.position,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

export function computeGoalPercent(
  currentValue: number,
  targetValue: number,
): number {
  if (targetValue <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((currentValue / targetValue) * 100)));
}

export function serializeGoal(
  row: GoalRecord,
  milestones: GoalMilestoneDTO[] = [],
  linkedTasks: GoalLinkedTaskSummary[] = [],
  linkedHabits: GoalLinkedHabitSummary[] = [],
): GoalDTO {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    category: row.category,
    horizon: row.horizon,
    targetValue: row.targetValue,
    currentValue: row.currentValue,
    unit: row.unit,
    autoTrackMode: row.autoTrackMode,
    targetDate: row.targetDate ?? null,
    status: row.status,
    reflectionNotes: row.reflectionNotes ?? null,
    progressPercent: computeGoalPercent(row.currentValue, row.targetValue),
    milestones,
    linkedTasks,
    linkedHabits,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

/**
 * Recalculates a goal's currentValue and status when in LINKED_ITEMS mode.
 * Returns whether the goal newly transitioned to COMPLETED (for Event Bus emission).
 */
export async function recalculateGoalProgress(
  executor: DbExecutor,
  userId: string,
  goalId: string,
): Promise<{
  goal: GoalRecord;
  newlyCompleted: boolean;
} | null> {
  const [goal] = await executor
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));

  if (!goal) return null;
  if (goal.autoTrackMode !== "LINKED_ITEMS" || goal.status === "ARCHIVED") {
    return { goal, newlyCompleted: false };
  }

  const todayKey = getISTDateKey();
  const windowStartKey = addDaysToISTDateKey(todayKey, -29);

  const [milestoneRows, taskRows, habitRows, workoutRows] = await Promise.all([
    executor
      .select({
        isCompleted: goalMilestones.isCompleted,
      })
      .from(goalMilestones)
      .where(
        and(eq(goalMilestones.goalId, goalId), eq(goalMilestones.userId, userId)),
      ),
    executor
      .select({
        status: tasks.status,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.goalId, goalId),
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
        ),
      ),
    executor
      .select({
        id: habits.id,
        frequency: habits.frequency,
      })
      .from(habits)
      .where(
        and(
          eq(habits.goalId, goalId),
          eq(habits.userId, userId),
          eq(habits.isArchived, false),
        ),
      ),
    executor
      .select({
        status: workouts.status,
      })
      .from(workouts)
      .where(and(eq(workouts.goalId, goalId), eq(workouts.userId, userId))),
  ]);

  let completedHabits30d = 0;
  let targetHabits30d = 0;

  if (habitRows.length > 0) {
    const habitIds = habitRows.map((h) => h.id);
    const logs = await executor
      .select({
        habitId: habitLogs.habitId,
        logDate: habitLogs.logDate,
        isCompleted: habitLogs.isCompleted,
      })
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, userId),
          inArray(habitLogs.habitId, habitIds),
          gte(habitLogs.logDate, windowStartKey),
          lte(habitLogs.logDate, todayKey),
          eq(habitLogs.isCompleted, true),
        ),
      );

    for (const habit of habitRows) {
      const matchingLogs = logs.filter((l) => l.habitId === habit.id);
      if (habit.frequency === "DAILY") {
        targetHabits30d += 30;
        completedHabits30d += Math.min(30, matchingLogs.length);
      } else if (habit.frequency === "WEEKLY") {
        targetHabits30d += 4;
        const distinctWeeks = new Set(
          matchingLogs.map((l) => getISTWeekKey(l.logDate)),
        );
        completedHabits30d += Math.min(4, distinctWeeks.size);
      } else {
        targetHabits30d += 1;
        const distinctMonths = new Set(
          matchingLogs.map((l) => getISTMonthKey(l.logDate)),
        );
        completedHabits30d += Math.min(1, distinctMonths.size);
      }
    }
  }

  const completedMilestones = milestoneRows.filter((m) => m.isCompleted).length;
  const completedTasks = taskRows.filter((t) => t.status === "COMPLETED").length;
  const completedWorkouts = workoutRows.filter(
    (w) => w.status === "COMPLETED",
  ).length;

  const totalUnits =
    milestoneRows.length +
    taskRows.length +
    workoutRows.length +
    targetHabits30d;
  const completedUnits =
    completedMilestones +
    completedTasks +
    completedWorkouts +
    completedHabits30d;

  let nextCurrentValue = goal.currentValue;
  if (totalUnits > 0) {
    if (goal.unit === "%") {
      nextCurrentValue = Math.min(
        goal.targetValue,
        Math.round((completedUnits / totalUnits) * goal.targetValue),
      );
    } else {
      nextCurrentValue = Math.min(goal.targetValue, completedUnits);
    }
  }

  let nextStatus: GoalStatus = goal.status;
  if (nextCurrentValue >= goal.targetValue && goal.targetValue > 0 && totalUnits > 0) {
    nextStatus = "COMPLETED";
  } else if (totalUnits > 0 && goal.status === "COMPLETED") {
    nextStatus = "ACTIVE";
  }

  const newlyCompleted = goal.status !== "COMPLETED" && nextStatus === "COMPLETED";

  if (
    nextCurrentValue === goal.currentValue &&
    nextStatus === goal.status
  ) {
    return { goal, newlyCompleted: false };
  }

  const [updated] = await executor
    .update(goals)
    .set({
      currentValue: nextCurrentValue,
      status: nextStatus,
    })
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .returning();

  return {
    goal: updated ?? goal,
    newlyCompleted,
  };
}

export async function listGoalOptionsForUser(
  userId: string,
): Promise<GoalOptionDTO[]> {
  return db
    .select({
      id: goals.id,
      title: goals.title,
      status: goals.status,
    })
    .from(goals)
    .where(and(eq(goals.userId, userId), eq(goals.status, "ACTIVE")))
    .orderBy(desc(goals.createdAt));
}

export async function listGoalsForUser(userId: string): Promise<GoalDTO[]> {
  const todayKey = getISTDateKey();
  const windowStartKey = addDaysToISTDateKey(todayKey, -29);

  const [goalRows, milestoneRows, linkedTaskRows, linkedHabitRows] =
    await Promise.all([
      db
        .select()
        .from(goals)
        .where(eq(goals.userId, userId))
        .orderBy(asc(goals.status), desc(goals.createdAt)),
      db
        .select()
        .from(goalMilestones)
        .where(eq(goalMilestones.userId, userId))
        .orderBy(asc(goalMilestones.position), asc(goalMilestones.id)),
      db
        .select({
          id: tasks.id,
          goalId: tasks.goalId,
          title: tasks.title,
          status: tasks.status,
          priority: tasks.priority,
          dueDate: tasks.dueDate,
        })
        .from(tasks)
        .where(and(eq(tasks.userId, userId), isNull(tasks.parentTaskId))),
      db
        .select({
          id: habits.id,
          goalId: habits.goalId,
          title: habits.title,
          frequency: habits.frequency,
          isArchived: habits.isArchived,
        })
        .from(habits)
        .where(eq(habits.userId, userId)),
    ]);

  const activeLinkedHabits = linkedHabitRows.filter(
    (h) => h.goalId && !h.isArchived,
  );
  const habitCompletionCountMap = new Map<string, number>();

  if (activeLinkedHabits.length > 0) {
    const logs = await db
      .select({
        habitId: habitLogs.habitId,
      })
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, userId),
          inArray(
            habitLogs.habitId,
            activeLinkedHabits.map((h) => h.id),
          ),
          gte(habitLogs.logDate, windowStartKey),
          lte(habitLogs.logDate, todayKey),
          eq(habitLogs.isCompleted, true),
        ),
      );

    for (const log of logs) {
      habitCompletionCountMap.set(
        log.habitId,
        (habitCompletionCountMap.get(log.habitId) ?? 0) + 1,
      );
    }
  }

  return goalRows.map((goal) => {
    const goalMilestonesList = milestoneRows
      .filter((m) => m.goalId === goal.id)
      .map(serializeMilestone);

    const goalTasks = linkedTaskRows
      .filter((t) => t.goalId === goal.id)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate ?? null,
      }));

    const goalHabits = activeLinkedHabits
      .filter((h) => h.goalId === goal.id)
      .map((h) => ({
        id: h.id,
        title: h.title,
        frequency: h.frequency,
        completions30d: habitCompletionCountMap.get(h.id) ?? 0,
      }));

    return serializeGoal(goal, goalMilestonesList, goalTasks, goalHabits);
  });
}

export interface CreateGoalInput {
  title: string;
  description?: string | null;
  category?: GoalCategory;
  horizon?: GoalHorizon;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  autoTrackMode?: GoalAutoTrackMode;
  targetDate?: string | null;
  status?: GoalStatus;
  reflectionNotes?: string | null;
  milestones?: Array<{ title: string; dueDate?: string | null }>;
  linkedTaskIds?: string[];
  linkedHabitIds?: string[];
}

export async function createGoalForUser(
  userId: string,
  input: CreateGoalInput,
): Promise<GoalDTO> {
  const result = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(goals)
      .values({
        userId,
        title: input.title,
        description: input.description ?? null,
        category: input.category ?? "PERSONAL",
        horizon: input.horizon ?? "QUARTERLY",
        targetValue: input.targetValue ?? 100,
        currentValue: input.currentValue ?? 0,
        unit: input.unit ?? "%",
        autoTrackMode: input.autoTrackMode ?? "LINKED_ITEMS",
        targetDate: input.targetDate ?? null,
        status: input.status ?? "ACTIVE",
        reflectionNotes: input.reflectionNotes ?? null,
      })
      .returning();

    if (!created) {
      throw new DomainError("Failed to create goal.", 500);
    }

    if (input.milestones && input.milestones.length > 0) {
      await tx.insert(goalMilestones).values(
        input.milestones.map((m, idx) => ({
          goalId: created.id,
          userId,
          title: m.title,
          dueDate: m.dueDate ?? null,
          position: idx,
        })),
      );
    }

    if (input.linkedTaskIds && input.linkedTaskIds.length > 0) {
      await tx
        .update(tasks)
        .set({ goalId: created.id })
        .where(
          and(eq(tasks.userId, userId), inArray(tasks.id, input.linkedTaskIds)),
        );
    }

    if (input.linkedHabitIds && input.linkedHabitIds.length > 0) {
      await tx
        .update(habits)
        .set({ goalId: created.id })
        .where(
          and(
            eq(habits.userId, userId),
            inArray(habits.id, input.linkedHabitIds),
          ),
        );
    }

    const recalc = await recalculateGoalProgress(tx, userId, created.id);
    return {
      goalId: created.id,
      newlyCompleted: recalc?.newlyCompleted ?? false,
    };
  });

  if (result.newlyCompleted) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: result.goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listGoalsForUser(userId);
  const found = all.find((g) => g.id === result.goalId);
  if (!found) {
    throw new DomainError("Goal created but could not be loaded.", 500);
  }
  return found;
}

export interface UpdateGoalInput {
  title?: string;
  description?: string | null;
  category?: GoalCategory;
  horizon?: GoalHorizon;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  autoTrackMode?: GoalAutoTrackMode;
  targetDate?: string | null;
  status?: GoalStatus;
  reflectionNotes?: string | null;
  linkedTaskIds?: string[];
  linkedHabitIds?: string[];
}

export async function updateGoalForUser(
  userId: string,
  goalId: string,
  patch: UpdateGoalInput,
): Promise<GoalDTO> {
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(goals)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));

    if (!existing) {
      throw new DomainError("Goal not found.", 404);
    }

    const nextTarget = patch.targetValue ?? existing.targetValue;
    const nextCurrent = patch.currentValue ?? existing.currentValue;
    let nextStatus = patch.status ?? existing.status;

    if (
      patch.currentValue !== undefined &&
      (patch.autoTrackMode ?? existing.autoTrackMode) === "MANUAL" &&
      nextStatus !== "ARCHIVED"
    ) {
      nextStatus = nextCurrent >= nextTarget ? "COMPLETED" : "ACTIVE";
    }

    await tx
      .update(goals)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description }
          : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.horizon !== undefined ? { horizon: patch.horizon } : {}),
        ...(patch.targetValue !== undefined
          ? { targetValue: patch.targetValue }
          : {}),
        ...(patch.currentValue !== undefined
          ? { currentValue: patch.currentValue }
          : {}),
        ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
        ...(patch.autoTrackMode !== undefined
          ? { autoTrackMode: patch.autoTrackMode }
          : {}),
        ...(patch.targetDate !== undefined
          ? { targetDate: patch.targetDate }
          : {}),
        ...(patch.reflectionNotes !== undefined
          ? { reflectionNotes: patch.reflectionNotes }
          : {}),
        status: nextStatus,
      })
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));

    if (patch.linkedTaskIds !== undefined) {
      await tx
        .update(tasks)
        .set({ goalId: null })
        .where(and(eq(tasks.userId, userId), eq(tasks.goalId, goalId)));
      if (patch.linkedTaskIds.length > 0) {
        await tx
          .update(tasks)
          .set({ goalId })
          .where(
            and(
              eq(tasks.userId, userId),
              inArray(tasks.id, patch.linkedTaskIds),
            ),
          );
      }
    }

    if (patch.linkedHabitIds !== undefined) {
      await tx
        .update(habits)
        .set({ goalId: null })
        .where(and(eq(habits.userId, userId), eq(habits.goalId, goalId)));
      if (patch.linkedHabitIds.length > 0) {
        await tx
          .update(habits)
          .set({ goalId })
          .where(
            and(
              eq(habits.userId, userId),
              inArray(habits.id, patch.linkedHabitIds),
            ),
          );
      }
    }

    const recalc = await recalculateGoalProgress(tx, userId, goalId);
    const manualCompletedNow =
      existing.status !== "COMPLETED" &&
      (recalc?.goal.status ?? nextStatus) === "COMPLETED";

    return {
      newlyCompleted: Boolean(recalc?.newlyCompleted || manualCompletedNow),
    };
  });

  if (outcome.newlyCompleted) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listGoalsForUser(userId);
  const found = all.find((g) => g.id === goalId);
  if (!found) {
    throw new DomainError("Goal not found.", 404);
  }
  return found;
}

export async function createMilestoneForGoal(
  userId: string,
  goalId: string,
  input: { title: string; dueDate?: string | null; position?: number },
): Promise<GoalDTO> {
  const outcome = await db.transaction(async (tx) => {
    const [goal] = await tx
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));
    if (!goal) {
      throw new DomainError("Goal not found.", 404);
    }

    const existingCount = await tx
      .select({ id: goalMilestones.id })
      .from(goalMilestones)
      .where(eq(goalMilestones.goalId, goalId));

    await tx.insert(goalMilestones).values({
      goalId,
      userId,
      title: input.title,
      dueDate: input.dueDate ?? null,
      position: input.position ?? existingCount.length,
    });

    const recalc = await recalculateGoalProgress(tx, userId, goalId);
    return { newlyCompleted: recalc?.newlyCompleted ?? false };
  });

  if (outcome.newlyCompleted) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listGoalsForUser(userId);
  const found = all.find((g) => g.id === goalId);
  if (!found) throw new DomainError("Goal not found.", 404);
  return found;
}

export async function updateMilestoneForGoal(
  userId: string,
  goalId: string,
  milestoneId: string,
  patch: {
    title?: string;
    isCompleted?: boolean;
    dueDate?: string | null;
    position?: number;
  },
): Promise<GoalDTO> {
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(goalMilestones)
      .where(
        and(
          eq(goalMilestones.id, milestoneId),
          eq(goalMilestones.goalId, goalId),
          eq(goalMilestones.userId, userId),
        ),
      );
    if (!existing) {
      throw new DomainError("Milestone not found.", 404);
    }

    const completedNow =
      !existing.isCompleted && patch.isCompleted === true;
    const uncompletedNow =
      existing.isCompleted && patch.isCompleted === false;

    await tx
      .update(goalMilestones)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.isCompleted !== undefined
          ? { isCompleted: patch.isCompleted }
          : {}),
        ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
        ...(patch.position !== undefined ? { position: patch.position } : {}),
        ...(completedNow
          ? { completedAt: nowUTC() }
          : uncompletedNow
            ? { completedAt: null }
            : {}),
      })
      .where(
        and(
          eq(goalMilestones.id, milestoneId),
          eq(goalMilestones.goalId, goalId),
          eq(goalMilestones.userId, userId),
        ),
      );

    await recalculateGoalProgress(tx, userId, goalId);
    return { completedNow };
  });

  if (outcome.completedNow) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId,
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  const all = await listGoalsForUser(userId);
  const found = all.find((g) => g.id === goalId);
  if (!found) throw new DomainError("Goal not found.", 404);
  return found;
}

export async function deleteMilestoneForGoal(
  userId: string,
  goalId: string,
  milestoneId: string,
): Promise<GoalDTO> {
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(goalMilestones)
      .where(
        and(
          eq(goalMilestones.id, milestoneId),
          eq(goalMilestones.goalId, goalId),
          eq(goalMilestones.userId, userId),
        ),
      )
      .returning({ id: goalMilestones.id });

    if (!deleted) {
      throw new DomainError("Milestone not found.", 404);
    }

    await recalculateGoalProgress(tx, userId, goalId);
  });

  const all = await listGoalsForUser(userId);
  const found = all.find((g) => g.id === goalId);
  if (!found) throw new DomainError("Goal not found.", 404);
  return found;
}
