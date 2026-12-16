import { z } from "zod";
import {
  TIME_BLOCK_CATEGORIES,
  TIME_BLOCK_STATUSES,
} from "@/db/schema/planner";
import {
  RECURRENCE_RULES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/db/schema/tasks";

function isValidCalendarDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const istDateKeySchema = z
  .string()
  .refine(isValidCalendarDateKey, "Date must be a valid YYYY-MM-DD date.");

export const PROJECT_COLOR_PRESETS = [
  { label: "Indigo", value: "#6366F1" },
  { label: "Emerald", value: "#10B981" },
  { label: "Amber", value: "#F59E0B" },
  { label: "Rose", value: "#F43F5E" },
  { label: "Sky", value: "#0EA5E9" },
  { label: "Violet", value: "#8B5CF6" },
  { label: "Slate", value: "#64748B" },
] as const;

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required.")
    .max(60, "Project name must be 60 characters or fewer."),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex value.")
    .default("#6366F1"),
  icon: z.string().trim().max(32).nullable().optional(),
});

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Project name is required.")
      .max(60, "Project name must be 60 characters or fewer.")
      .optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex value.")
      .optional(),
    icon: z.string().trim().max(32).nullable().optional(),
    isArchived: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a project.",
  });

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(240, "Task title must be 240 characters or fewer."),
  description: z.string().trim().max(5000).nullable().optional(),
  projectId: z.string().trim().min(1).nullable().optional(),
  goalId: z.string().trim().min(1).nullable().optional(),
  parentTaskId: z.string().trim().min(1).nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
  status: z.enum(TASK_STATUSES).default("PENDING"),
  dueDate: istDateKeySchema.nullable().optional(),
  reminderAt: z.string().datetime({ offset: true }).nullable().optional(),
  recurrenceRule: z.enum(RECURRENCE_RULES).nullable().optional(),
  position: z.number().int().min(0).optional(),
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title is required.")
      .max(240, "Task title must be 240 characters or fewer.")
      .optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    projectId: z.string().trim().min(1).nullable().optional(),
    goalId: z.string().trim().min(1).nullable().optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    dueDate: istDateKeySchema.nullable().optional(),
    reminderAt: z.string().datetime({ offset: true }).nullable().optional(),
    recurrenceRule: z.enum(RECURRENCE_RULES).nullable().optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a task.",
  });

export const reorderTasksSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        position: z.number().int().min(0),
      }),
    )
    .min(1)
    .max(500),
});

export const createTimeBlockSchema = z
  .object({
    taskId: z.string().trim().min(1).nullable().optional(),
    title: z
      .string()
      .trim()
      .min(1, "Time block title is required.")
      .max(240, "Title must be 240 characters or fewer."),
    notes: z.string().trim().max(5000).nullable().optional(),
    category: z.enum(TIME_BLOCK_CATEGORIES).default("WORK"),
    blockDate: istDateKeySchema,
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    status: z.enum(TIME_BLOCK_STATUSES).default("PENDING"),
    isRecurringDaily: z.boolean().default(false),
  })
  .refine((data) => data.endMinute > data.startMinute, {
    message: "End time must be after start time.",
    path: ["endMinute"],
  });

export const updateTimeBlockSchema = z
  .object({
    taskId: z.string().trim().min(1).nullable().optional(),
    title: z
      .string()
      .trim()
      .min(1, "Time block title is required.")
      .max(240, "Title must be 240 characters or fewer.")
      .optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    category: z.enum(TIME_BLOCK_CATEGORIES).optional(),
    blockDate: istDateKeySchema.optional(),
    startMinute: z.number().int().min(0).max(1439).optional(),
    endMinute: z.number().int().min(1).max(1440).optional(),
    status: z.enum(TIME_BLOCK_STATUSES).optional(),
    isRecurringDaily: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a time block.",
  });
