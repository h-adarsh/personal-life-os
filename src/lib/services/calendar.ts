import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { goalMilestones, goals } from "@/db/schema/goals";
import { habitLogs, habits } from "@/db/schema/habits";
import { timeBlocks } from "@/db/schema/planner";
import { tasks } from "@/db/schema/tasks";
import { getISTDateKey } from "@/lib/date";
import {
  serializeTask,
  serializeTimeBlock,
  type TaskDTO,
  type TimeBlockDTO,
} from "@/lib/services/execution";

export interface CalendarMilestoneDTO {
  id: string;
  goalId: string;
  goalTitle: string;
  title: string;
  isCompleted: boolean;
  dueDate: string;
}

export interface CalendarHabitSummaryDTO {
  dateKey: string;
  completedCount: number;
  totalActiveHabits: number;
  ratio: number;
}

export interface UnifiedCalendarData {
  startKey: string;
  endKey: string;
  todayKey: string;
  timeBlocks: TimeBlockDTO[];
  tasks: TaskDTO[];
  milestones: CalendarMilestoneDTO[];
  habitSummaries: Record<string, CalendarHabitSummaryDTO>;
}

export async function getCalendarDataForRange(
  userId: string,
  startKey: string,
  endKey: string,
): Promise<UnifiedCalendarData> {
  const todayKey = getISTDateKey();

  const [blockRows, taskRows, milestoneRows, activeHabits, logRows] =
    await Promise.all([
      db
        .select({
          block: timeBlocks,
          taskTitle: tasks.title,
          taskStatus: tasks.status,
          taskPriority: tasks.priority,
        })
        .from(timeBlocks)
        .leftJoin(tasks, eq(timeBlocks.taskId, tasks.id))
        .where(
          and(
            eq(timeBlocks.userId, userId),
            gte(timeBlocks.blockDate, startKey),
            lte(timeBlocks.blockDate, endKey),
          ),
        )
        .orderBy(asc(timeBlocks.blockDate), asc(timeBlocks.startMinute)),
      db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            isNull(tasks.parentTaskId),
            gte(tasks.dueDate, startKey),
            lte(tasks.dueDate, endKey),
          ),
        )
        .orderBy(asc(tasks.dueDate), asc(tasks.position)),
      db
        .select({
          milestone: goalMilestones,
          goalTitle: goals.title,
        })
        .from(goalMilestones)
        .innerJoin(goals, eq(goalMilestones.goalId, goals.id))
        .where(
          and(
            eq(goalMilestones.userId, userId),
            gte(goalMilestones.dueDate, startKey),
            lte(goalMilestones.dueDate, endKey),
          ),
        )
        .orderBy(asc(goalMilestones.dueDate), asc(goalMilestones.position)),
      db
        .select({ id: habits.id })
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
            gte(habitLogs.logDate, startKey),
            lte(habitLogs.logDate, endKey),
            eq(habitLogs.isCompleted, true),
          ),
        ),
    ]);

  const activeHabitIds = new Set(activeHabits.map((h) => h.id));
  const totalActiveHabits = activeHabits.length;

  const completedPerDay = new Map<string, number>();
  for (const log of logRows) {
    if (!activeHabitIds.has(log.habitId)) continue;
    completedPerDay.set(
      log.logDate,
      (completedPerDay.get(log.logDate) ?? 0) + 1,
    );
  }

  const habitSummaries: Record<string, CalendarHabitSummaryDTO> = {};
  for (const [dateKey, completedCount] of completedPerDay.entries()) {
    habitSummaries[dateKey] = {
      dateKey,
      completedCount,
      totalActiveHabits,
      ratio:
        totalActiveHabits > 0
          ? Math.min(1, completedCount / totalActiveHabits)
          : 0,
    };
  }

  return {
    startKey,
    endKey,
    todayKey,
    timeBlocks: blockRows.map(({ block, taskTitle, taskStatus, taskPriority }) =>
      serializeTimeBlock(
        block,
        taskTitle && taskStatus && taskPriority
          ? { title: taskTitle, status: taskStatus, priority: taskPriority }
          : null,
      ),
    ),
    tasks: taskRows.map(serializeTask),
    milestones: milestoneRows
      .filter((r) => Boolean(r.milestone.dueDate))
      .map(({ milestone, goalTitle }) => ({
        id: milestone.id,
        goalId: milestone.goalId,
        goalTitle,
        title: milestone.title,
        isCompleted: milestone.isCompleted,
        dueDate: milestone.dueDate!,
      })),
    habitSummaries,
  };
}
