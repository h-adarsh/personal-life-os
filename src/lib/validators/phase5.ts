import { z } from "zod";
import { JOURNAL_ENTRY_TYPES } from "@/db/schema/journal";
import { istDateKeySchema } from "@/lib/validators/phase1";

const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .default([]);

export const createJournalEntrySchema = z.object({
  entryDate: istDateKeySchema,
  entryType: z.enum(JOURNAL_ENTRY_TYPES).default("DAILY_REFLECTION"),
  title: z
    .string()
    .trim()
    .min(1, "Entry title is required.")
    .max(200, "Title must be 200 characters or fewer."),
  content: z
    .string()
    .trim()
    .min(1, "Content cannot be empty.")
    .max(50_000, "Content exceeds supported length."),
  moodScore: z.number().int().min(1).max(5).nullable().optional(),
  energyScore: z.number().int().min(1).max(5).nullable().optional(),
  tags: tagsSchema.optional(),
  isPinned: z.boolean().default(false),
  goalId: z.string().trim().min(1).nullable().optional(),
  projectId: z.string().trim().min(1).nullable().optional(),
});

export const updateJournalEntrySchema = z
  .object({
    entryDate: istDateKeySchema.optional(),
    entryType: z.enum(JOURNAL_ENTRY_TYPES).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).max(50_000).optional(),
    moodScore: z.number().int().min(1).max(5).nullable().optional(),
    energyScore: z.number().int().min(1).max(5).nullable().optional(),
    tags: tagsSchema.optional(),
    isPinned: z.boolean().optional(),
    goalId: z.string().trim().min(1).nullable().optional(),
    projectId: z.string().trim().min(1).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a journal entry.",
  });

export const analyticsWindowSchema = z.enum(["7", "30", "90"]).default("30");
