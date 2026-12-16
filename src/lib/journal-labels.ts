import type { JournalEntryType } from "@/db/schema/journal";

export const JOURNAL_ENTRY_TYPE_LABELS: Record<JournalEntryType, string> = {
  DAILY_REFLECTION: "Daily Reflection",
  WEEKLY_REVIEW: "Weekly Review",
  NOTE: "Note",
  GRATITUDE: "Gratitude",
};

export interface JournalPromptTemplate {
  id: string;
  label: string;
  entryType: JournalEntryType;
  defaultTitle: string;
  content: string;
  defaultTags: string[];
}

export const JOURNAL_PROMPT_TEMPLATES: JournalPromptTemplate[] = [
  {
    id: "morning-intention",
    label: "Morning Intention",
    entryType: "DAILY_REFLECTION",
    defaultTitle: "Morning Intention",
    defaultTags: ["morning", "focus"],
    content: [
      "## Top 3 Priorities Today",
      "- ",
      "- ",
      "- ",
      "",
      "## Mindful Intention",
      "How do I want to show up today?",
      "",
      "## Grateful For",
      "- ",
    ].join("\n"),
  },
  {
    id: "evening-shutdown",
    label: "Evening Shutdown",
    entryType: "DAILY_REFLECTION",
    defaultTitle: "Evening Shutdown",
    defaultTags: ["evening", "shutdown"],
    content: [
      "## Wins Today",
      "- ",
      "",
      "## Blockers / Lessons",
      "- ",
      "",
      "## Tomorrow's Top Priority",
      "- ",
    ].join("\n"),
  },
  {
    id: "weekly-review",
    label: "Weekly Review",
    entryType: "WEEKLY_REVIEW",
    defaultTitle: "Weekly Review",
    defaultTags: ["weekly-review"],
    content: [
      "## Key Highlights & Milestones",
      "- ",
      "",
      "## What Worked vs. What Slipped",
      "- Worked: ",
      "- Slipped: ",
      "",
      "## Next Week's Focus",
      "- ",
    ].join("\n"),
  },
  {
    id: "gratitude",
    label: "Gratitude Log",
    entryType: "GRATITUDE",
    defaultTitle: "Daily Gratitude",
    defaultTags: ["gratitude"],
    content: [
      "## Three Things I Appreciate Today",
      "1. ",
      "2. ",
      "3. ",
    ].join("\n"),
  },
];
