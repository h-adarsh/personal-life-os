export type ModuleGroup =
  | "Overview"
  | "Execution"
  | "Life & Health"
  | "Reflection & Insights";

export type ModuleIconKey =
  | "home"
  | "planner"
  | "tasks"
  | "habits"
  | "goals"
  | "calendar"
  | "finance"
  | "fitness"
  | "meals"
  | "routines"
  | "journal"
  | "analytics"
  | "settings";

export const CURRENT_ACTIVE_PHASE = 5 as const;

export interface LifeOSModule {
  id: ModuleIconKey;
  name: string;
  href: string;
  group: ModuleGroup;
  phase: 0 | 1 | 2 | 3 | 4 | 5;
  description: string;
  keywords: string[];
  mobileQuickBar?: boolean;
}

export const MODULE_GROUPS: readonly ModuleGroup[] = [
  "Overview",
  "Execution",
  "Life & Health",
  "Reflection & Insights",
] as const;

export const LIFE_OS_MODULES: readonly LifeOSModule[] = [
  {
    id: "home",
    name: "Home",
    href: "/",
    group: "Overview",
    phase: 0,
    description: "Command center overview, system status, and IST daily brief.",
    keywords: ["dashboard", "overview", "today", "status"],
    mobileQuickBar: true,
  },
  {
    id: "planner",
    name: "Daily Planner",
    href: "/planner",
    group: "Execution",
    phase: 1,
    description: "Time-blocked daily plan, top priorities, and focus sessions.",
    keywords: ["schedule", "timeblock", "today", "agenda"],
    mobileQuickBar: true,
  },
  {
    id: "tasks",
    name: "Tasks",
    href: "/tasks",
    group: "Execution",
    phase: 1,
    description: "Inbox, projects, priorities, and recurring action items.",
    keywords: ["todo", "inbox", "projects", "checklist"],
    mobileQuickBar: true,
  },
  {
    id: "habits",
    name: "Habits",
    href: "/habits",
    group: "Execution",
    phase: 2,
    description: "Daily streaks, consistency heatmaps, and keystone behaviors.",
    keywords: ["streaks", "tracking", "consistency"],
  },
  {
    id: "goals",
    name: "Goals",
    href: "/goals",
    group: "Execution",
    phase: 2,
    description: "Quarterly OKRs, milestones, and long-horizon outcomes.",
    keywords: ["okrs", "milestones", "targets", "vision"],
  },
  {
    id: "calendar",
    name: "Calendar",
    href: "/calendar",
    group: "Execution",
    phase: 2,
    description: "Unified IST week and month view across deadlines and events.",
    keywords: ["events", "week", "month", "deadlines"],
  },
  {
    id: "finance",
    name: "Finance",
    href: "/finance",
    group: "Life & Health",
    phase: 3,
    description: "Accounts, expense ledger, monthly budgets, and net worth.",
    keywords: ["money", "expenses", "budget", "ledger"],
  },
  {
    id: "fitness",
    name: "Fitness",
    href: "/fitness",
    group: "Life & Health",
    phase: 3,
    description: "Workouts, progressive overload logs, and recovery metrics.",
    keywords: ["workouts", "gym", "training", "health"],
  },
  {
    id: "meals",
    name: "Meals & Groceries",
    href: "/meals",
    group: "Life & Health",
    phase: 4,
    description: "Meal prep planning, pantry inventory, and grocery checkouts.",
    keywords: ["food", "nutrition", "recipes", "shopping"],
  },
  {
    id: "routines",
    name: "Routines",
    href: "/routines",
    group: "Life & Health",
    phase: 4,
    description: "Morning and evening checklists that automate your daily flow.",
    keywords: ["morning", "evening", "rituals", "checklists"],
  },
  {
    id: "journal",
    name: "Journal & Notes",
    href: "/journal",
    group: "Reflection & Insights",
    phase: 5,
    description: "Daily reflections, markdown notes, and weekly reviews.",
    keywords: ["writing", "notes", "diary", "reflection"],
    mobileQuickBar: true,
  },
  {
    id: "analytics",
    name: "Analytics",
    href: "/analytics",
    group: "Reflection & Insights",
    phase: 5,
    description: "Cross-domain correlations and personal telemetry trends.",
    keywords: ["metrics", "charts", "insights", "reports"],
  },
  {
    id: "settings",
    name: "Settings",
    href: "/settings",
    group: "Reflection & Insights",
    phase: 0,
    description: "Owner profile, appearance theme, timezone, and session control.",
    keywords: ["profile", "theme", "dark mode", "account", "logout"],
  },
] as const;

export interface PhaseRoadmapItem {
  phase: 0 | 1 | 2 | 3 | 4 | 5;
  title: string;
  summary: string;
  modules: string[];
  status: "complete" | "upcoming";
}

export const PHASE_ROADMAP: readonly PhaseRoadmapItem[] = [
  {
    phase: 0,
    title: "Foundation, Auth & Shell",
    summary:
      "Drizzle + Supabase pooler client, Better Auth single-owner lock, IST time helpers, collapsible shell, and OCI deployment.",
    modules: ["Home", "Settings", "Health API"],
    status: "complete",
  },
  {
    phase: 1,
    title: "Core Execution Engine",
    summary:
      "Projects, 1-level subtasks, recurring tasks, 24h IST Daily Planner, and bidirectional sync via Event Bus.",
    modules: ["Tasks", "Daily Planner"],
    status: "complete",
  },
  {
    phase: 2,
    title: "Consistency & Horizon",
    summary:
      "Habit streaks & 7d/30d matrices, auto-tracked Goals & milestones, and unified IST Calendar.",
    modules: ["Habits", "Goals", "Calendar"],
    status: "complete",
  },
  {
    phase: 3,
    title: "Vitality & Capital",
    summary:
      "INR personal finance ledger, budgets, subscriptions, savings goals, and fitness/vitals tracking.",
    modules: ["Finance", "Fitness"],
    status: "complete",
  },
  {
    phase: 4,
    title: "Daily Operations",
    summary:
      "Weekly IST meal planner, recipe library, INR grocery checkout synced to Finance, and Morning/Night routines.",
    modules: ["Meals & Groceries", "Routines"],
    status: "complete",
  },
  {
    phase: 5,
    title: "Reflection & Telemetry",
    summary:
      "Daily reflections & markdown notes, cross-module personal Analytics, and full JSON backup export.",
    modules: ["Journal & Notes", "Analytics"],
    status: "complete",
  },
] as const;
