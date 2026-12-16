import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyHealthMetrics,
  exerciseLogs,
  workouts,
  type DailyHealthMetricRecord,
  type ExerciseLogRecord,
  type WorkoutRecord,
  type WorkoutStatus,
  type WorkoutType,
} from "@/db/schema/fitness";
import { goals } from "@/db/schema/goals";
import { habitLogs, habits } from "@/db/schema/habits";
import { timeBlocks } from "@/db/schema/planner";
import { addDaysToISTDateKey, getISTDateKey, nowUTC } from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import {
  listGoalOptionsForUser,
  recalculateGoalProgress,
  type GoalOptionDTO,
} from "@/lib/services/goals";

export interface DailyHealthMetricDTO {
  metricDate: string;
  steps: number;
  waterMl: number;
  sleepHours: number | null;
  sleepQuality: number | null;
  weightKg: number | null;
  notes: string | null;
}

export interface ExerciseLogDTO {
  id: string;
  exerciseName: string;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  position: number;
}

export interface WorkoutDTO {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  timeBlockId: string | null;
  timeBlockTitle: string | null;
  title: string;
  workoutType: WorkoutType;
  workoutDate: string;
  durationMinutes: number;
  distanceKm: number | null;
  caloriesBurned: number | null;
  status: WorkoutStatus;
  notes: string | null;
  completedAt: string | null;
  exercises: ExerciseLogDTO[];
}

export interface FitnessDayData {
  dateKey: string;
  todayKey: string;
  metrics: DailyHealthMetricDTO;
  workouts: WorkoutDTO[];
  weeklySummary: {
    completedWorkouts: number;
    totalActiveMinutes: number;
    totalDistanceKm: number;
    avgDailySteps: number;
    avgSleepHours: number | null;
  };
  weightTrend: Array<{ dateKey: string; weightKg: number }>;
  goalOptions: GoalOptionDTO[];
  timeBlockOptions: Array<{ id: string; title: string; startMinute: number }>;
}

const HYDRATION_KEYWORD_RE = /\b(water|hydrate|hydration|drink)\b/i;
const WORKOUT_HABIT_KEYWORD_RE =
  /\b(exercise|workout|gym|run|running|fitness|training|cardio|yoga|walk)\b/i;

function roundFloat(
  value: number | null | undefined,
  decimals = 2,
): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function serializeMetrics(
  dateKey: string,
  row?: DailyHealthMetricRecord | null,
): DailyHealthMetricDTO {
  return {
    metricDate: dateKey,
    steps: row?.steps ?? 0,
    waterMl: row?.waterMl ?? 0,
    sleepHours: roundFloat(row?.sleepHours, 2),
    sleepQuality: row?.sleepQuality ?? null,
    weightKg: roundFloat(row?.weightKg, 2),
    notes: row?.notes ?? null,
  };
}

function serializeExercise(row: ExerciseLogRecord): ExerciseLogDTO {
  return {
    id: row.id,
    exerciseName: row.exerciseName,
    sets: row.sets ?? null,
    reps: row.reps ?? null,
    weightKg: roundFloat(row.weightKg, 2),
    durationSeconds: row.durationSeconds ?? null,
    position: row.position,
  };
}

function serializeWorkout(
  row: WorkoutRecord,
  exercises: ExerciseLogDTO[],
  goalTitle: string | null,
  timeBlockTitle: string | null,
): WorkoutDTO {
  return {
    id: row.id,
    goalId: row.goalId ?? null,
    goalTitle,
    timeBlockId: row.timeBlockId ?? null,
    timeBlockTitle,
    title: row.title,
    workoutType: row.workoutType,
    workoutDate: row.workoutDate,
    durationMinutes: row.durationMinutes,
    distanceKm: roundFloat(row.distanceKm, 2),
    caloriesBurned: row.caloriesBurned ?? null,
    status: row.status,
    notes: row.notes ?? null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    exercises,
  };
}

export async function getFitnessDayData(
  userId: string,
  dateKey: string,
): Promise<FitnessDayData> {
  const todayKey = getISTDateKey();
  const weekStartKey = addDaysToISTDateKey(dateKey, -6);
  const thirtyStartKey = addDaysToISTDateKey(dateKey, -29);

  const [
    metricRows30d,
    dayWorkoutRows,
    weekWorkoutRows,
    goalOptions,
    dayTimeBlocks,
  ] = await Promise.all([
    db
      .select()
      .from(dailyHealthMetrics)
      .where(
        and(
          eq(dailyHealthMetrics.userId, userId),
          gte(dailyHealthMetrics.metricDate, thirtyStartKey),
          lte(dailyHealthMetrics.metricDate, dateKey),
        ),
      )
      .orderBy(asc(dailyHealthMetrics.metricDate)),
    db
      .select({
        workout: workouts,
        goalTitle: goals.title,
        timeBlockTitle: timeBlocks.title,
      })
      .from(workouts)
      .leftJoin(goals, eq(workouts.goalId, goals.id))
      .leftJoin(timeBlocks, eq(workouts.timeBlockId, timeBlocks.id))
      .where(
        and(eq(workouts.userId, userId), eq(workouts.workoutDate, dateKey)),
      )
      .orderBy(asc(workouts.createdAt)),
    db
      .select({
        status: workouts.status,
        durationMinutes: workouts.durationMinutes,
        distanceKm: workouts.distanceKm,
      })
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          gte(workouts.workoutDate, weekStartKey),
          lte(workouts.workoutDate, dateKey),
        ),
      ),
    listGoalOptionsForUser(userId),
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

  const exerciseRows =
    dayWorkoutRows.length > 0
      ? await db
          .select()
          .from(exerciseLogs)
          .where(eq(exerciseLogs.userId, userId))
          .orderBy(asc(exerciseLogs.position))
      : [];

  const exercisesByWorkout = new Map<string, ExerciseLogDTO[]>();
  for (const ex of exerciseRows) {
    const list = exercisesByWorkout.get(ex.workoutId) ?? [];
    list.push(serializeExercise(ex));
    exercisesByWorkout.set(ex.workoutId, list);
  }

  const todayMetric = metricRows30d.find((m) => m.metricDate === dateKey);
  const weekMetrics = metricRows30d.filter((m) => m.metricDate >= weekStartKey);

  const stepsDays = weekMetrics.filter((m) => m.steps > 0);
  const avgDailySteps =
    stepsDays.length > 0
      ? Math.round(
          stepsDays.reduce((sum, m) => sum + m.steps, 0) / stepsDays.length,
        )
      : 0;

  const sleepDays = weekMetrics.filter(
    (m): m is DailyHealthMetricRecord & { sleepHours: number } =>
      m.sleepHours !== null,
  );
  const avgSleepHours =
    sleepDays.length > 0
      ? Math.round(
          (sleepDays.reduce((sum, m) => sum + m.sleepHours, 0) /
            sleepDays.length) *
            10,
        ) / 10
      : null;

  const completedWeekWorkouts = weekWorkoutRows.filter(
    (w) => w.status === "COMPLETED",
  );
  const totalActiveMinutes = completedWeekWorkouts.reduce(
    (sum, w) => sum + w.durationMinutes,
    0,
  );
  const totalDistanceKm =
    Math.round(
      completedWeekWorkouts.reduce((sum, w) => sum + (w.distanceKm ?? 0), 0) *
        10,
    ) / 10;

  const weightTrend = metricRows30d
    .filter(
      (m): m is DailyHealthMetricRecord & { weightKg: number } =>
        m.weightKg !== null,
    )
    .map((m) => ({
      dateKey: m.metricDate,
      weightKg: roundFloat(m.weightKg, 2) ?? m.weightKg,
    }));

  return {
    dateKey,
    todayKey,
    metrics: serializeMetrics(dateKey, todayMetric),
    workouts: dayWorkoutRows.map(({ workout, goalTitle, timeBlockTitle }) =>
      serializeWorkout(
        workout,
        exercisesByWorkout.get(workout.id) ?? [],
        goalTitle ?? null,
        timeBlockTitle ?? null,
      ),
    ),
    weeklySummary: {
      completedWorkouts: completedWeekWorkouts.length,
      totalActiveMinutes,
      totalDistanceKm,
      avgDailySteps,
      avgSleepHours,
    },
    weightTrend,
    goalOptions,
    timeBlockOptions: dayTimeBlocks,
  };
}

export async function upsertHealthMetricsForDate(
  userId: string,
  input: {
    metricDate: string;
    steps?: number;
    stepsDelta?: number;
    waterMl?: number;
    waterDeltaMl?: number;
    sleepHours?: number | null;
    sleepQuality?: number | null;
    weightKg?: number | null;
    notes?: string | null;
  },
): Promise<{
  metrics: DailyHealthMetricDTO;
  syncedHydrationHabitTitle: string | null;
}> {
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(dailyHealthMetrics)
      .where(
        and(
          eq(dailyHealthMetrics.userId, userId),
          eq(dailyHealthMetrics.metricDate, input.metricDate),
        ),
      );

    const nextSteps =
      input.stepsDelta !== undefined
        ? Math.max(0, (existing?.steps ?? 0) + input.stepsDelta)
        : input.steps !== undefined
          ? Math.max(0, input.steps)
          : (existing?.steps ?? 0);

    const nextWaterMl =
      input.waterDeltaMl !== undefined
        ? Math.max(0, (existing?.waterMl ?? 0) + input.waterDeltaMl)
        : input.waterMl !== undefined
          ? Math.max(0, input.waterMl)
          : (existing?.waterMl ?? 0);

    const nextSleepHours =
      input.sleepHours !== undefined
        ? input.sleepHours
        : (existing?.sleepHours ?? null);
    const nextSleepQuality =
      input.sleepQuality !== undefined
        ? input.sleepQuality
        : (existing?.sleepQuality ?? null);
    const nextWeightKg =
      input.weightKg !== undefined
        ? input.weightKg
        : (existing?.weightKg ?? null);
    const nextNotes =
      input.notes !== undefined ? input.notes : (existing?.notes ?? null);

    const [saved] = await tx
      .insert(dailyHealthMetrics)
      .values({
        userId,
        metricDate: input.metricDate,
        steps: nextSteps,
        waterMl: nextWaterMl,
        sleepHours: nextSleepHours,
        sleepQuality: nextSleepQuality,
        weightKg: nextWeightKg,
        notes: nextNotes,
      })
      .onConflictDoUpdate({
        target: [dailyHealthMetrics.userId, dailyHealthMetrics.metricDate],
        set: {
          steps: nextSteps,
          waterMl: nextWaterMl,
          sleepHours: nextSleepHours,
          sleepQuality: nextSleepQuality,
          weightKg: nextWeightKg,
          notes: nextNotes,
          updatedAt: nowUTC(),
        },
      })
      .returning();

    if (!saved) {
      throw new DomainError("Failed to save daily health metrics.", 500);
    }

    // Health Metrics <-> Hydration Habit Sync
    let syncedHydrationHabitTitle: string | null = null;
    const syncedHabitEvents: Array<{ habitId: string; completed: boolean }> = [];
    const newlyCompletedGoalIds: string[] = [];

    if (input.waterMl !== undefined || input.waterDeltaMl !== undefined) {
      const userHabits = await tx
        .select()
        .from(habits)
        .where(
          and(
            eq(habits.userId, userId),
            eq(habits.isArchived, false),
            eq(habits.frequency, "DAILY"),
          ),
        );

      const glasses = Math.floor(nextWaterMl / 250);
      for (const habit of userHabits) {
        if (!HYDRATION_KEYWORD_RE.test(habit.title)) continue;
        const completed = glasses >= habit.targetCount;

        await tx
          .insert(habitLogs)
          .values({
            habitId: habit.id,
            userId,
            logDate: input.metricDate,
            completedCount: glasses,
            isCompleted: completed,
          })
          .onConflictDoUpdate({
            target: [habitLogs.habitId, habitLogs.logDate],
            set: {
              completedCount: glasses,
              isCompleted: completed,
              updatedAt: nowUTC(),
            },
          });

        syncedHydrationHabitTitle = habit.title;
        syncedHabitEvents.push({ habitId: habit.id, completed });

        if (habit.goalId) {
          const recalc = await recalculateGoalProgress(tx, userId, habit.goalId);
          if (recalc?.newlyCompleted) newlyCompletedGoalIds.push(habit.goalId);
        }
      }
    }

    return {
      saved,
      syncedHydrationHabitTitle,
      syncedHabitEvents,
      newlyCompletedGoalIds,
    };
  });

  const ts = nowUTC().toISOString();
  for (const evt of outcome.syncedHabitEvents) {
    await eventBus.emit("HABIT_LOGGED", {
      habitId: evt.habitId,
      dateKey: input.metricDate,
      completed: evt.completed,
      loggedAtUtc: ts,
    });
  }
  for (const goalId of outcome.newlyCompletedGoalIds) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId,
      milestoneId: "goal-completed",
      reachedAtUtc: ts,
    });
  }

  return {
    metrics: serializeMetrics(input.metricDate, outcome.saved),
    syncedHydrationHabitTitle: outcome.syncedHydrationHabitTitle,
  };
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

async function applyWorkoutCompletionCascade(
  executor: DbExecutor,
  userId: string,
  workout: WorkoutRecord,
): Promise<{
  syncedBlockId: string | null;
  syncedHabits: Array<{ habitId: string; title: string }>;
  newlyCompletedGoalIds: string[];
}> {
  let syncedBlockId: string | null = null;
  const syncedHabits: Array<{ habitId: string; title: string }> = [];
  const newlyCompletedGoalIds: string[] = [];

  // 1. Mark linked time_block COMPLETED
  if (workout.timeBlockId) {
    const [updatedBlk] = await executor
      .update(timeBlocks)
      .set({ status: "COMPLETED" })
      .where(
        and(
          eq(timeBlocks.id, workout.timeBlockId),
          eq(timeBlocks.userId, userId),
        ),
      )
      .returning({ id: timeBlocks.id });
    syncedBlockId = updatedBlk?.id ?? null;
  }

  // 2. Auto-complete active HEALTH daily workout habits
  const healthHabits = await executor
    .select()
    .from(habits)
    .where(
      and(
        eq(habits.userId, userId),
        eq(habits.isArchived, false),
        eq(habits.frequency, "DAILY"),
        eq(habits.category, "HEALTH"),
      ),
    );

  for (const habit of healthHabits) {
    if (!WORKOUT_HABIT_KEYWORD_RE.test(habit.title)) continue;

    await executor
      .insert(habitLogs)
      .values({
        habitId: habit.id,
        userId,
        logDate: workout.workoutDate,
        completedCount: habit.targetCount,
        isCompleted: true,
      })
      .onConflictDoUpdate({
        target: [habitLogs.habitId, habitLogs.logDate],
        set: {
          completedCount: habit.targetCount,
          isCompleted: true,
          updatedAt: nowUTC(),
        },
      });

    syncedHabits.push({ habitId: habit.id, title: habit.title });

    if (habit.goalId) {
      const recalc = await recalculateGoalProgress(
        executor,
        userId,
        habit.goalId,
      );
      if (recalc?.newlyCompleted) newlyCompletedGoalIds.push(habit.goalId);
    }
  }

  // 3. Recalculate workout's linked goal
  if (workout.goalId) {
    const recalc = await recalculateGoalProgress(
      executor,
      userId,
      workout.goalId,
    );
    if (recalc?.newlyCompleted) newlyCompletedGoalIds.push(workout.goalId);
  }

  return { syncedBlockId, syncedHabits, newlyCompletedGoalIds };
}

export interface ExerciseLogInput {
  exerciseName: string;
  sets?: number | null;
  reps?: number | null;
  weightKg?: number | null;
  durationSeconds?: number | null;
}

export async function createWorkoutForUser(
  userId: string,
  input: {
    title: string;
    workoutType?: WorkoutType;
    workoutDate: string;
    durationMinutes?: number;
    distanceKm?: number | null;
    caloriesBurned?: number | null;
    status?: WorkoutStatus;
    goalId?: string | null;
    timeBlockId?: string | null;
    notes?: string | null;
    exercises?: ExerciseLogInput[];
  },
): Promise<{
  workout: WorkoutDTO;
  syncedHabitTitles: string[];
}> {
  if (input.goalId) {
    const [g] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, input.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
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

  const outcome = await db.transaction(async (tx) => {
    const resolvedStatus = input.status ?? "PLANNED";
    const resolvedType = input.workoutType ?? "STRENGTH";
    const resolvedDuration = input.durationMinutes ?? 30;
    const completedAt = resolvedStatus === "COMPLETED" ? nowUTC() : null;
    const [created] = await tx
      .insert(workouts)
      .values({
        userId,
        goalId: input.goalId ?? null,
        timeBlockId: input.timeBlockId ?? null,
        title: input.title,
        workoutType: resolvedType,
        workoutDate: input.workoutDate,
        durationMinutes: resolvedDuration,
        distanceKm: input.distanceKm ?? null,
        caloriesBurned: input.caloriesBurned ?? null,
        status: resolvedStatus,
        notes: input.notes ?? null,
        completedAt,
      })
      .returning();

    if (!created) {
      throw new DomainError("Failed to create workout.", 500);
    }

    let createdExercises: ExerciseLogRecord[] = [];
    if (input.exercises && input.exercises.length > 0) {
      createdExercises = await tx
        .insert(exerciseLogs)
        .values(
          input.exercises.map((ex, idx) => ({
            workoutId: created.id,
            userId,
            exerciseName: ex.exerciseName,
            sets: ex.sets ?? null,
            reps: ex.reps ?? null,
            weightKg: ex.weightKg ?? null,
            durationSeconds: ex.durationSeconds ?? null,
            position: idx,
          })),
        )
        .returning();
    }

    let cascade: {
      syncedBlockId: string | null;
      syncedHabits: Array<{ habitId: string; title: string }>;
      newlyCompletedGoalIds: string[];
    } = {
      syncedBlockId: null,
      syncedHabits: [],
      newlyCompletedGoalIds: [],
    };

    if (created.status === "COMPLETED") {
      cascade = await applyWorkoutCompletionCascade(tx, userId, created);
    } else if (created.goalId) {
      await recalculateGoalProgress(tx, userId, created.goalId);
    }

    const [goalRow, blockRow] = await Promise.all([
      created.goalId
        ? tx
            .select({ title: goals.title })
            .from(goals)
            .where(eq(goals.id, created.goalId))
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
      createdExercises,
      cascade,
      goalTitle: goalRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
    };
  });

  const ts = nowUTC().toISOString();
  if (outcome.created.status === "COMPLETED") {
    await eventBus.emit("WORKOUT_COMPLETED", {
      workoutId: outcome.created.id,
      durationMinutes: outcome.created.durationMinutes,
      caloriesBurned: outcome.created.caloriesBurned ?? undefined,
      completedAtUtc: (outcome.created.completedAt ?? nowUTC()).toISOString(),
    });
  }

  for (const h of outcome.cascade.syncedHabits) {
    await eventBus.emit("HABIT_LOGGED", {
      habitId: h.habitId,
      dateKey: outcome.created.workoutDate,
      completed: true,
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
    workout: serializeWorkout(
      outcome.created,
      outcome.createdExercises.map(serializeExercise),
      outcome.goalTitle,
      outcome.timeBlockTitle,
    ),
    syncedHabitTitles: outcome.cascade.syncedHabits.map((h) => h.title),
  };
}

export async function updateWorkoutForUser(
  userId: string,
  workoutId: string,
  patch: Partial<{
    title: string;
    workoutType: WorkoutType;
    workoutDate: string;
    durationMinutes: number;
    distanceKm: number | null;
    caloriesBurned: number | null;
    status: WorkoutStatus;
    goalId: string | null;
    timeBlockId: string | null;
    notes: string | null;
    exercises: ExerciseLogInput[];
  }>,
): Promise<{
  workout: WorkoutDTO;
  syncedHabitTitles: string[];
}> {
  if (patch.goalId) {
    const [g] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, patch.goalId), eq(goals.userId, userId)));
    if (!g) throw new DomainError("Linked goal not found.", 404);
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

  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(workouts)
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)));

    if (!existing) {
      throw new DomainError("Workout not found.", 404);
    }

    const nextStatus = patch.status ?? existing.status;
    const completedNow =
      existing.status !== "COMPLETED" && nextStatus === "COMPLETED";
    const uncompletedNow =
      existing.status === "COMPLETED" && nextStatus !== "COMPLETED";

    const [updated] = await tx
      .update(workouts)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.workoutType !== undefined
          ? { workoutType: patch.workoutType }
          : {}),
        ...(patch.workoutDate !== undefined
          ? { workoutDate: patch.workoutDate }
          : {}),
        ...(patch.durationMinutes !== undefined
          ? { durationMinutes: patch.durationMinutes }
          : {}),
        ...(patch.distanceKm !== undefined
          ? { distanceKm: patch.distanceKm }
          : {}),
        ...(patch.caloriesBurned !== undefined
          ? { caloriesBurned: patch.caloriesBurned }
          : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.goalId !== undefined ? { goalId: patch.goalId } : {}),
        ...(patch.timeBlockId !== undefined
          ? { timeBlockId: patch.timeBlockId }
          : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(completedNow
          ? { completedAt: nowUTC() }
          : uncompletedNow
            ? { completedAt: null }
            : {}),
      })
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)))
      .returning();

    if (!updated) {
      throw new DomainError("Workout not found.", 404);
    }

    if (patch.exercises !== undefined) {
      await tx
        .delete(exerciseLogs)
        .where(
          and(
            eq(exerciseLogs.workoutId, workoutId),
            eq(exerciseLogs.userId, userId),
          ),
        );
      if (patch.exercises.length > 0) {
        await tx.insert(exerciseLogs).values(
          patch.exercises.map((ex, idx) => ({
            workoutId,
            userId,
            exerciseName: ex.exerciseName,
            sets: ex.sets ?? null,
            reps: ex.reps ?? null,
            weightKg: ex.weightKg ?? null,
            durationSeconds: ex.durationSeconds ?? null,
            position: idx,
          })),
        );
      }
    }

    const exRows = await tx
      .select()
      .from(exerciseLogs)
      .where(eq(exerciseLogs.workoutId, workoutId))
      .orderBy(asc(exerciseLogs.position));

    let cascade: {
      syncedBlockId: string | null;
      syncedHabits: Array<{ habitId: string; title: string }>;
      newlyCompletedGoalIds: string[];
    } = {
      syncedBlockId: null,
      syncedHabits: [],
      newlyCompletedGoalIds: [],
    };

    if (completedNow) {
      cascade = await applyWorkoutCompletionCascade(tx, userId, updated);
    } else {
      if (existing.goalId && existing.goalId !== updated.goalId) {
        await recalculateGoalProgress(tx, userId, existing.goalId);
      }
      if (updated.goalId && (uncompletedNow || existing.goalId !== updated.goalId)) {
        const recalc = await recalculateGoalProgress(tx, userId, updated.goalId);
        if (recalc?.newlyCompleted) {
          cascade.newlyCompletedGoalIds.push(updated.goalId);
        }
      }
    }

    const [goalRow, blockRow] = await Promise.all([
      updated.goalId
        ? tx
            .select({ title: goals.title })
            .from(goals)
            .where(eq(goals.id, updated.goalId))
        : Promise.resolve([]),
      updated.timeBlockId
        ? tx
            .select({ title: timeBlocks.title })
            .from(timeBlocks)
            .where(eq(timeBlocks.id, updated.timeBlockId))
        : Promise.resolve([]),
    ]);

    return {
      updated,
      completedNow,
      exRows,
      cascade,
      goalTitle: goalRow[0]?.title ?? null,
      timeBlockTitle: blockRow[0]?.title ?? null,
    };
  });

  const ts = nowUTC().toISOString();
  if (outcome.completedNow) {
    await eventBus.emit("WORKOUT_COMPLETED", {
      workoutId: outcome.updated.id,
      durationMinutes: outcome.updated.durationMinutes,
      caloriesBurned: outcome.updated.caloriesBurned ?? undefined,
      completedAtUtc: (outcome.updated.completedAt ?? nowUTC()).toISOString(),
    });
  }

  for (const h of outcome.cascade.syncedHabits) {
    await eventBus.emit("HABIT_LOGGED", {
      habitId: h.habitId,
      dateKey: outcome.updated.workoutDate,
      completed: true,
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
    workout: serializeWorkout(
      outcome.updated,
      outcome.exRows.map(serializeExercise),
      outcome.goalTitle,
      outcome.timeBlockTitle,
    ),
    syncedHabitTitles: outcome.cascade.syncedHabits.map((h) => h.title),
  };
}

export async function deleteWorkoutForUser(
  userId: string,
  workoutId: string,
): Promise<string> {
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(workouts)
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)))
      .returning({ id: workouts.id, goalId: workouts.goalId });

    if (!deleted) {
      throw new DomainError("Workout not found.", 404);
    }

    if (deleted.goalId) {
      await recalculateGoalProgress(tx, userId, deleted.goalId);
    }
  });

  return workoutId;
}
