import { and, asc, desc, eq, inArray, isNull, lte, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { goals } from "@/db/schema/goals";
import {
  timeBlocks,
  type TimeBlockCategory,
  type TimeBlockRecord,
  type TimeBlockStatus,
} from "@/db/schema/planner";
import {
  projects,
  tasks,
  type ProjectRecord,
  type TaskPriority,
  type TaskRecord,
  type TaskRecurrenceRule,
  type TaskStatus,
} from "@/db/schema/tasks";
import {
  addDaysToISTDateKey,
  getISTDateKey,
  getNextRecurrenceDateKey,
  nowUTC,
} from "@/lib/date";
import { DomainError } from "@/lib/errors";
import { eventBus } from "@/lib/events";
import { recalculateGoalProgress } from "@/lib/services/goals";

export { DomainError };

export interface ProjectDTO {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDTO {
  id: string;
  projectId: string | null;
  goalId: string | null;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  reminderAt: string | null;
  recurrenceRule: TaskRecurrenceRule | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface TimeBlockDTO {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  taskStatus: TaskStatus | null;
  taskPriority: TaskPriority | null;
  title: string;
  notes: string | null;
  category: TimeBlockCategory;
  blockDate: string;
  startMinute: number;
  endMinute: number;
  status: TimeBlockStatus;
  isRecurringDaily: boolean;
  createdAt: string;
  updatedAt: string;
}

export function serializeProject(row: ProjectRecord): ProjectDTO {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon ?? null,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeTask(row: TaskRecord): TaskDTO {
  return {
    id: row.id,
    projectId: row.projectId ?? null,
    goalId: row.goalId ?? null,
    parentTaskId: row.parentTaskId ?? null,
    title: row.title,
    description: row.description ?? null,
    priority: row.priority,
    status: row.status,
    dueDate: row.dueDate ?? null,
    reminderAt: row.reminderAt ? row.reminderAt.toISOString() : null,
    recurrenceRule: row.recurrenceRule ?? null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeTimeBlock(
  row: TimeBlockRecord,
  linkedTask?: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
  } | null,
): TimeBlockDTO {
  return {
    id: row.id,
    taskId: row.taskId ?? null,
    taskTitle: linkedTask?.title ?? null,
    taskStatus: linkedTask?.status ?? null,
    taskPriority: linkedTask?.priority ?? null,
    title: row.title,
    notes: row.notes ?? null,
    category: row.category,
    blockDate: row.blockDate,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    status: row.status,
    isRecurringDaily: row.isRecurringDaily,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listProjectsForUser(
  userId: string,
  includeArchived = true,
): Promise<ProjectDTO[]> {
  const conditions = includeArchived
    ? eq(projects.userId, userId)
    : and(eq(projects.userId, userId), eq(projects.isArchived, false));

  const rows = await db
    .select()
    .from(projects)
    .where(conditions)
    .orderBy(asc(projects.isArchived), asc(projects.createdAt));

  return rows.map(serializeProject);
}

export async function listTasksForUser(userId: string): Promise<TaskDTO[]> {
  const rows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .orderBy(asc(tasks.position), desc(tasks.createdAt));

  return rows.map(serializeTask);
}

export async function listTimeBlocksForDate(
  userId: string,
  blockDate: string,
): Promise<TimeBlockDTO[]> {
  const rows = await db
    .select({
      block: timeBlocks,
      taskTitle: tasks.title,
      taskStatus: tasks.status,
      taskPriority: tasks.priority,
    })
    .from(timeBlocks)
    .leftJoin(tasks, eq(timeBlocks.taskId, tasks.id))
    .where(
      and(eq(timeBlocks.userId, userId), eq(timeBlocks.blockDate, blockDate)),
    )
    .orderBy(asc(timeBlocks.startMinute), asc(timeBlocks.endMinute));

  return rows.map(({ block, taskTitle, taskStatus, taskPriority }) =>
    serializeTimeBlock(
      block,
      taskTitle && taskStatus && taskPriority
        ? { title: taskTitle, status: taskStatus, priority: taskPriority }
        : null,
    ),
  );
}

export async function listUnscheduledPriorityTasks(
  userId: string,
  blockDate: string,
): Promise<TaskDTO[]> {
  const [candidateTasks, blocksOnDate] = await Promise.all([
    db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
          ne(tasks.status, "COMPLETED"),
          or(lte(tasks.dueDate, blockDate), eq(tasks.priority, "HIGH")),
        ),
      )
      .orderBy(asc(tasks.dueDate), asc(tasks.position), desc(tasks.createdAt)),
    db
      .select({ taskId: timeBlocks.taskId })
      .from(timeBlocks)
      .where(
        and(eq(timeBlocks.userId, userId), eq(timeBlocks.blockDate, blockDate)),
      ),
  ]);

  const scheduledTaskIds = new Set(
    blocksOnDate
      .map((item) => item.taskId)
      .filter((id): id is string => Boolean(id)),
  );

  return candidateTasks
    .filter((task) => !scheduledTaskIds.has(task.id))
    .map(serializeTask);
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  projectId?: string | null;
  goalId?: string | null;
  parentTaskId?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
  reminderAt?: string | null;
  recurrenceRule?: TaskRecurrenceRule | null;
  position?: number;
}

export async function createTaskForUser(
  userId: string,
  input: CreateTaskInput,
): Promise<TaskDTO> {
  if (input.projectId) {
    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, input.projectId), eq(projects.userId, userId)));
    if (!project) {
      throw new DomainError("Selected project was not found.", 404);
    }
  }

  if (input.goalId) {
    const [goal] = await db
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, input.goalId), eq(goals.userId, userId)));
    if (!goal) {
      throw new DomainError("Selected goal was not found.", 404);
    }
  }

  let resolvedProjectId = input.projectId ?? null;
  let resolvedGoalId = input.goalId ?? null;

  if (input.parentTaskId) {
    const [parent] = await db
      .select()
      .from(tasks)
      .where(
        and(eq(tasks.id, input.parentTaskId), eq(tasks.userId, userId)),
      );
    if (!parent) {
      throw new DomainError("Parent task was not found.", 404);
    }
    if (parent.parentTaskId) {
      throw new DomainError("Only 1-level subtasks are supported.", 400);
    }
    if (!resolvedProjectId && parent.projectId) {
      resolvedProjectId = parent.projectId;
    }
    if (!resolvedGoalId && parent.goalId) {
      resolvedGoalId = parent.goalId;
    }
  }

  const completedAt = input.status === "COMPLETED" ? nowUTC() : null;

  const outcome = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(tasks)
      .values({
        userId,
        projectId: resolvedProjectId,
        goalId: resolvedGoalId,
        parentTaskId: input.parentTaskId ?? null,
        title: input.title,
        description: input.description ?? null,
        priority: input.priority ?? "MEDIUM",
        status: input.status ?? "PENDING",
        dueDate: input.dueDate ?? null,
        reminderAt: input.reminderAt ? new Date(input.reminderAt) : null,
        recurrenceRule: input.recurrenceRule ?? null,
        completedAt,
        position: input.position ?? 0,
      })
      .returning();

    if (!created) {
      throw new DomainError("Failed to create task.", 500);
    }

    let newlyCompletedGoalId: string | null = null;
    if (created.goalId && !created.parentTaskId) {
      const recalc = await recalculateGoalProgress(tx, userId, created.goalId);
      if (recalc?.newlyCompleted) newlyCompletedGoalId = created.goalId;
    }

    return { created, newlyCompletedGoalId };
  });

  if (outcome.created.status === "COMPLETED") {
    await eventBus.emit("TASK_COMPLETED", {
      taskId: outcome.created.id,
      title: outcome.created.title,
      completedAtUtc: (outcome.created.completedAt ?? nowUTC()).toISOString(),
      projectId: outcome.created.projectId ?? undefined,
    });
  }

  if (outcome.newlyCompletedGoalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.newlyCompletedGoalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  return serializeTask(outcome.created);
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  projectId?: string | null;
  goalId?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
  reminderAt?: string | null;
  recurrenceRule?: TaskRecurrenceRule | null;
  position?: number;
}

export interface UpdateTaskResult {
  task: TaskDTO;
  spawnedTask: TaskDTO | null;
  syncedBlockIds: string[];
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

async function applyTaskCompletionSync(
  executor: DbExecutor,
  userId: string,
  existing: TaskRecord,
  patch: UpdateTaskInput,
): Promise<{
  updated: TaskRecord;
  spawned: TaskRecord | null;
  syncedBlockIds: string[];
  didCompleteNow: boolean;
  newlyCompletedGoalId: string | null;
}> {
  const nextStatus = patch.status ?? existing.status;
  const didCompleteNow =
    existing.status !== "COMPLETED" && nextStatus === "COMPLETED";
  const didUncomplete =
    existing.status === "COMPLETED" && nextStatus !== "COMPLETED";

  const completedAtValue = didCompleteNow
    ? nowUTC()
    : didUncomplete
      ? null
      : existing.completedAt;

  const [updated] = await executor
    .update(tasks)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.description !== undefined
        ? { description: patch.description }
        : {}),
      ...(patch.projectId !== undefined ? { projectId: patch.projectId } : {}),
      ...(patch.goalId !== undefined ? { goalId: patch.goalId } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.reminderAt !== undefined
        ? { reminderAt: patch.reminderAt ? new Date(patch.reminderAt) : null }
        : {}),
      ...(patch.recurrenceRule !== undefined
        ? { recurrenceRule: patch.recurrenceRule }
        : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
      completedAt: completedAtValue,
    })
    .where(and(eq(tasks.id, existing.id), eq(tasks.userId, userId)))
    .returning();

  if (!updated) {
    throw new DomainError("Task not found.", 404);
  }

  let spawned: TaskRecord | null = null;
  const syncedBlockIds: string[] = [];

  if (didCompleteNow) {
    // 1. Recurring task spawn
    if (updated.recurrenceRule) {
      const nextDueDate = getNextRecurrenceDateKey(
        updated.dueDate,
        updated.recurrenceRule,
      );
      const [nextRow] = await executor
        .insert(tasks)
        .values({
          userId,
          projectId: updated.projectId,
          goalId: updated.goalId,
          parentTaskId: updated.parentTaskId,
          title: updated.title,
          description: updated.description,
          priority: updated.priority,
          status: "PENDING",
          dueDate: nextDueDate,
          reminderAt: null,
          recurrenceRule: updated.recurrenceRule,
          completedAt: null,
          position: updated.position,
        })
        .returning();

      spawned = nextRow ?? null;
    }

    // 2. Task -> Today Time Blocks cross-module sync
    const todayKey = getISTDateKey();
    const updatedBlocks = await executor
      .update(timeBlocks)
      .set({ status: "COMPLETED" })
      .where(
        and(
          eq(timeBlocks.userId, userId),
          eq(timeBlocks.taskId, updated.id),
          eq(timeBlocks.blockDate, todayKey),
          eq(timeBlocks.status, "PENDING"),
        ),
      )
      .returning({ id: timeBlocks.id });

    for (const blk of updatedBlocks) {
      syncedBlockIds.push(blk.id);
    }
  }

  // 3. Recalculate linked Goal progress if goalId changed or task status changed
  let newlyCompletedGoalId: string | null = null;
  if (!updated.parentTaskId) {
    if (existing.goalId && existing.goalId !== updated.goalId) {
      await recalculateGoalProgress(executor, userId, existing.goalId);
    }
    if (updated.goalId && (didCompleteNow || didUncomplete || existing.goalId !== updated.goalId)) {
      const recalc = await recalculateGoalProgress(executor, userId, updated.goalId);
      if (recalc?.newlyCompleted) newlyCompletedGoalId = updated.goalId;
    }
  }

  return { updated, spawned, syncedBlockIds, didCompleteNow, newlyCompletedGoalId };
}

export async function updateTaskForUser(
  userId: string,
  taskId: string,
  patch: UpdateTaskInput,
): Promise<UpdateTaskResult> {
  if (patch.projectId) {
    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, patch.projectId), eq(projects.userId, userId)));
    if (!project) {
      throw new DomainError("Selected project was not found.", 404);
    }
  }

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
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));

    if (!existing) {
      throw new DomainError("Task not found.", 404);
    }

    return applyTaskCompletionSync(tx, userId, existing, patch);
  });

  if (outcome.didCompleteNow) {
    await eventBus.emit("TASK_COMPLETED", {
      taskId: outcome.updated.id,
      title: outcome.updated.title,
      completedAtUtc: (outcome.updated.completedAt ?? nowUTC()).toISOString(),
      projectId: outcome.updated.projectId ?? undefined,
    });
  }

  if (outcome.newlyCompletedGoalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: outcome.newlyCompletedGoalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  return {
    task: serializeTask(outcome.updated),
    spawnedTask: outcome.spawned ? serializeTask(outcome.spawned) : null,
    syncedBlockIds: outcome.syncedBlockIds,
  };
}

export async function deleteTaskForUser(
  userId: string,
  taskId: string,
): Promise<string> {
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning({
        id: tasks.id,
        goalId: tasks.goalId,
        parentTaskId: tasks.parentTaskId,
      });

    if (!deleted) {
      throw new DomainError("Task not found.", 404);
    }

    if (deleted.goalId && !deleted.parentTaskId) {
      await recalculateGoalProgress(tx, userId, deleted.goalId);
    }
  });

  return taskId;
}

export async function reorderTasksForUser(
  userId: string,
  items: Array<{ id: string; position: number }>,
): Promise<void> {
  const ids = items.map((item) => item.id);
  const owned = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), inArray(tasks.id, ids)));

  if (owned.length === 0) return;
  const ownedSet = new Set(owned.map((row) => row.id));

  await db.transaction(async (tx) => {
    for (const item of items) {
      if (!ownedSet.has(item.id)) continue;
      await tx
        .update(tasks)
        .set({ position: item.position })
        .where(and(eq(tasks.id, item.id), eq(tasks.userId, userId)));
    }
  });
}

export interface CreateTimeBlockInput {
  taskId?: string | null;
  title: string;
  notes?: string | null;
  category?: TimeBlockCategory;
  blockDate: string;
  startMinute: number;
  endMinute: number;
  status?: TimeBlockStatus;
  isRecurringDaily?: boolean;
}

export async function createTimeBlockForUser(
  userId: string,
  input: CreateTimeBlockInput,
): Promise<TimeBlockDTO> {
  if (input.endMinute <= input.startMinute) {
    throw new DomainError("End time must be after start time.", 400);
  }

  let linkedTask: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
  } | null = null;

  if (input.taskId) {
    const [taskRow] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, userId)));
    if (!taskRow) {
      throw new DomainError("Linked task was not found.", 404);
    }
    linkedTask = {
      title: taskRow.title,
      status: taskRow.status,
      priority: taskRow.priority,
    };
  }

  const [created] = await db
    .insert(timeBlocks)
    .values({
      userId,
      taskId: input.taskId ?? null,
      title: input.title,
      notes: input.notes ?? null,
      category: input.category ?? "WORK",
      blockDate: input.blockDate,
      startMinute: input.startMinute,
      endMinute: input.endMinute,
      status: input.status ?? "PENDING",
      isRecurringDaily: input.isRecurringDaily ?? false,
    })
    .returning();

  if (!created) {
    throw new DomainError("Failed to create time block.", 500);
  }

  return serializeTimeBlock(created, linkedTask);
}

export interface UpdateTimeBlockInput {
  taskId?: string | null;
  title?: string;
  notes?: string | null;
  category?: TimeBlockCategory;
  blockDate?: string;
  startMinute?: number;
  endMinute?: number;
  status?: TimeBlockStatus;
  isRecurringDaily?: boolean;
}

export interface UpdateTimeBlockResult {
  block: TimeBlockDTO;
  syncedTask: TaskDTO | null;
  spawnedTask: TaskDTO | null;
  spawnedDailyBlock: TimeBlockDTO | null;
}

export async function updateTimeBlockForUser(
  userId: string,
  blockId: string,
  patch: UpdateTimeBlockInput,
): Promise<UpdateTimeBlockResult> {
  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(timeBlocks)
      .where(and(eq(timeBlocks.id, blockId), eq(timeBlocks.userId, userId)));

    if (!existing) {
      throw new DomainError("Time block not found.", 404);
    }

    const nextStart = patch.startMinute ?? existing.startMinute;
    const nextEnd = patch.endMinute ?? existing.endMinute;
    if (nextEnd <= nextStart) {
      throw new DomainError("End time must be after start time.", 400);
    }

    if (patch.taskId) {
      const [taskExists] = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(eq(tasks.id, patch.taskId), eq(tasks.userId, userId)));
      if (!taskExists) {
        throw new DomainError("Linked task was not found.", 404);
      }
    }

    const [updated] = await tx
      .update(timeBlocks)
      .set({
        ...(patch.taskId !== undefined ? { taskId: patch.taskId } : {}),
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.blockDate !== undefined
          ? { blockDate: patch.blockDate }
          : {}),
        ...(patch.startMinute !== undefined
          ? { startMinute: patch.startMinute }
          : {}),
        ...(patch.endMinute !== undefined
          ? { endMinute: patch.endMinute }
          : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.isRecurringDaily !== undefined
          ? { isRecurringDaily: patch.isRecurringDaily }
          : {}),
      })
      .where(and(eq(timeBlocks.id, blockId), eq(timeBlocks.userId, userId)))
      .returning();

    if (!updated) {
      throw new DomainError("Time block not found.", 404);
    }

    let syncedTaskRow: TaskRecord | null = null;
    let spawnedTaskRow: TaskRecord | null = null;
    let didCompleteTaskNow = false;
    let newlyCompletedGoalId: string | null = null;
    let spawnedDailyBlockRow: TimeBlockRecord | null = null;

    const didCompleteBlockNow =
      existing.status !== "COMPLETED" && updated.status === "COMPLETED";

    // Cross-module sync: Time Block -> Linked Task
    if (didCompleteBlockNow && updated.taskId) {
      const [linkedTask] = await tx
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, updated.taskId), eq(tasks.userId, userId)));

      if (linkedTask && linkedTask.status !== "COMPLETED") {
        const taskOutcome = await applyTaskCompletionSync(
          tx,
          userId,
          linkedTask,
          { status: "COMPLETED" },
        );
        syncedTaskRow = taskOutcome.updated;
        spawnedTaskRow = taskOutcome.spawned;
        didCompleteTaskNow = taskOutcome.didCompleteNow;
        newlyCompletedGoalId = taskOutcome.newlyCompletedGoalId;
      } else if (linkedTask) {
        syncedTaskRow = linkedTask;
      }
    } else if (updated.taskId) {
      const [linkedTask] = await tx
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, updated.taskId), eq(tasks.userId, userId)));
      syncedTaskRow = linkedTask ?? null;
    }

    // Daily recurring time block spawn on completion
    if (didCompleteBlockNow && updated.isRecurringDaily) {
      const nextDate = addDaysToISTDateKey(updated.blockDate, 1);
      const [existingTomorrow] = await tx
        .select({ id: timeBlocks.id })
        .from(timeBlocks)
        .where(
          and(
            eq(timeBlocks.userId, userId),
            eq(timeBlocks.blockDate, nextDate),
            eq(timeBlocks.title, updated.title),
            eq(timeBlocks.startMinute, updated.startMinute),
            eq(timeBlocks.endMinute, updated.endMinute),
          ),
        );

      if (!existingTomorrow) {
        const [nextBlock] = await tx
          .insert(timeBlocks)
          .values({
            userId,
            taskId: null,
            title: updated.title,
            notes: updated.notes,
            category: updated.category,
            blockDate: nextDate,
            startMinute: updated.startMinute,
            endMinute: updated.endMinute,
            status: "PENDING",
            isRecurringDaily: true,
          })
          .returning();
        spawnedDailyBlockRow = nextBlock ?? null;
      }
    }

    return {
      updated,
      syncedTaskRow,
      spawnedTaskRow,
      didCompleteTaskNow,
      newlyCompletedGoalId,
      spawnedDailyBlockRow,
    };
  });

  if (result.didCompleteTaskNow && result.syncedTaskRow) {
    await eventBus.emit("TASK_COMPLETED", {
      taskId: result.syncedTaskRow.id,
      title: result.syncedTaskRow.title,
      completedAtUtc: (result.syncedTaskRow.completedAt ?? nowUTC()).toISOString(),
      projectId: result.syncedTaskRow.projectId ?? undefined,
    });
  }

  if (result.newlyCompletedGoalId) {
    await eventBus.emit("GOAL_MILESTONE_REACHED", {
      goalId: result.newlyCompletedGoalId,
      milestoneId: "goal-completed",
      reachedAtUtc: nowUTC().toISOString(),
    });
  }

  return {
    block: serializeTimeBlock(
      result.updated,
      result.syncedTaskRow
        ? {
            title: result.syncedTaskRow.title,
            status: result.syncedTaskRow.status,
            priority: result.syncedTaskRow.priority,
          }
        : null,
    ),
    syncedTask: result.syncedTaskRow
      ? serializeTask(result.syncedTaskRow)
      : null,
    spawnedTask: result.spawnedTaskRow
      ? serializeTask(result.spawnedTaskRow)
      : null,
    spawnedDailyBlock: result.spawnedDailyBlockRow
      ? serializeTimeBlock(result.spawnedDailyBlockRow, null)
      : null,
  };
}
