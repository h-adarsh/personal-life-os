"use client";

import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Dumbbell,
  Flame,
  HeartPulse,
  Laptop,
  Moon,
  Plus,
  Search,
  ShoppingBasket,
  StickyNote,
  Sun,
  Target,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ModuleIcon } from "@/components/layout/ModuleIcon";
import {
  CURRENT_ACTIVE_PHASE,
  LIFE_OS_MODULES,
  type ModuleIconKey,
} from "@/lib/modules";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNewTask: () => void;
  onNewTimeBlock: () => void;
  onNewHabit: () => void;
  onNewGoal: () => void;
  onLogExpense: () => void;
  onLogWorkout: () => void;
  onLogHealthMetrics: () => void;
  onAddGroceryItem: () => void;
  onPlanMeal: () => void;
  onNewJournalEntry: () => void;
  onQuickNote: () => void;
}

interface PaletteCommand {
  id: string;
  label: string;
  subtitle: string;
  category: string;
  keywords: string[];
  badge?: string;
  iconKey?: ModuleIconKey;
  actionIcon?:
    | "new-task"
    | "new-block"
    | "new-habit"
    | "new-goal"
    | "log-expense"
    | "log-workout"
    | "log-metrics"
    | "add-grocery"
    | "plan-meal"
    | "new-journal"
    | "quick-note";
  themeIcon?: "light" | "dark" | "system";
  action: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onNewTask,
  onNewTimeBlock,
  onNewHabit,
  onNewGoal,
  onLogExpense,
  onLogWorkout,
  onLogHealthMetrics,
  onAddGroceryItem,
  onPlanMeal,
  onNewJournalEntry,
  onQuickNote,
}: CommandPaletteProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const closePalette = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    onOpenChange(false);
  }, [onOpenChange]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const quickActions: PaletteCommand[] = [
      {
        id: "action-new-task",
        label: "New Task...",
        subtitle: "Capture a task with priority, project, IST due date, or recurrence",
        category: "Quick Actions",
        keywords: ["create", "add", "todo", "task", "new"],
        badge: "Action",
        actionIcon: "new-task",
        action: () => {
          closePalette();
          onNewTask();
        },
      },
      {
        id: "action-new-time-block",
        label: "New Time Block...",
        subtitle: "Schedule a focused block on today's IST Daily Planner",
        category: "Quick Actions",
        keywords: ["create", "add", "schedule", "planner", "time block", "new"],
        badge: "Action",
        actionIcon: "new-block",
        action: () => {
          closePalette();
          onNewTimeBlock();
        },
      },
      {
        id: "action-new-habit",
        label: "New Habit...",
        subtitle: "Start a daily, weekly, or monthly habit streak tracker",
        category: "Quick Actions",
        keywords: ["create", "add", "habit", "streak", "routine", "new"],
        badge: "Action",
        actionIcon: "new-habit",
        action: () => {
          closePalette();
          onNewHabit();
        },
      },
      {
        id: "action-new-goal",
        label: "New Goal...",
        subtitle: "Set a goal with milestones and linked tasks or habits",
        category: "Quick Actions",
        keywords: ["create", "add", "goal", "okr", "milestone", "new"],
        badge: "Action",
        actionIcon: "new-goal",
        action: () => {
          closePalette();
          onNewGoal();
        },
      },
      {
        id: "action-log-expense",
        label: "Log Expense...",
        subtitle: "Record an INR expense into your Finance ledger",
        category: "Quick Actions",
        keywords: ["log", "add", "expense", "finance", "money", "spend", "inr"],
        badge: "Action",
        actionIcon: "log-expense",
        action: () => {
          closePalette();
          onLogExpense();
        },
      },
      {
        id: "action-log-workout",
        label: "Log Workout...",
        subtitle: "Plan or complete a workout with exercise sets & reps",
        category: "Quick Actions",
        keywords: ["log", "add", "workout", "fitness", "gym", "run", "exercise"],
        badge: "Action",
        actionIcon: "log-workout",
        action: () => {
          closePalette();
          onLogWorkout();
        },
      },
      {
        id: "action-log-health-metrics",
        label: "Log Health Metrics...",
        subtitle: "Update today's steps, water intake, sleep, and body weight",
        category: "Quick Actions",
        keywords: ["log", "health", "vitals", "steps", "water", "sleep", "weight"],
        badge: "Action",
        actionIcon: "log-metrics",
        action: () => {
          closePalette();
          onLogHealthMetrics();
        },
      },
      {
        id: "action-add-grocery",
        label: "Add Grocery Item...",
        subtitle: "Add an item with quantity, category, and INR estimate",
        category: "Quick Actions",
        keywords: ["add", "grocery", "shopping", "food", "list", "pantry"],
        badge: "Action",
        actionIcon: "add-grocery",
        action: () => {
          closePalette();
          onAddGroceryItem();
        },
      },
      {
        id: "action-plan-meal",
        label: "Plan Meal...",
        subtitle: "Schedule a saved recipe or custom meal for today or this week",
        category: "Quick Actions",
        keywords: ["plan", "meal", "recipe", "breakfast", "lunch", "dinner"],
        badge: "Action",
        actionIcon: "plan-meal",
        action: () => {
          closePalette();
          onPlanMeal();
        },
      },
      {
        id: "action-new-journal",
        label: "New Journal Entry...",
        subtitle: "Log a daily reflection, mood/energy check-in, or weekly review",
        category: "Quick Actions",
        keywords: ["journal", "reflection", "mood", "energy", "diary", "new"],
        badge: "Action",
        actionIcon: "new-journal",
        action: () => {
          closePalette();
          onNewJournalEntry();
        },
      },
      {
        id: "action-quick-note",
        label: "Quick Note...",
        subtitle: "Capture a searchable markdown note linked to goals or projects",
        category: "Quick Actions",
        keywords: ["note", "markdown", "capture", "idea", "quick"],
        badge: "Action",
        actionIcon: "quick-note",
        action: () => {
          closePalette();
          onQuickNote();
        },
      },
    ];

    const moduleCommands: PaletteCommand[] = LIFE_OS_MODULES.map((mod) => ({
      id: `nav-${mod.id}`,
      label: mod.name,
      subtitle: mod.description,
      category: mod.group,
      keywords: [mod.group.toLowerCase(), ...mod.keywords],
      badge:
        mod.phase > CURRENT_ACTIVE_PHASE ? `Phase ${mod.phase}` : "Active",
      iconKey: mod.id,
      action: () => {
        router.push(mod.href);
        closePalette();
      },
    }));

    const themeCommands: PaletteCommand[] = [
      {
        id: "theme-light",
        label: "Switch to Light Mode",
        subtitle: "Use crisp light surface palette (#FAFAFA)",
        category: "Appearance",
        keywords: ["theme", "light", "bright", "day"],
        themeIcon: "light",
        action: () => {
          setTheme("light");
          closePalette();
        },
      },
      {
        id: "theme-dark",
        label: "Switch to Dark Mode",
        subtitle: "Use low-glare dark obsidian palette (#0B0D10)",
        category: "Appearance",
        keywords: ["theme", "dark", "night"],
        themeIcon: "dark",
        action: () => {
          setTheme("dark");
          closePalette();
        },
      },
      {
        id: "theme-system",
        label: "Use System Theme",
        subtitle: "Follow macOS / OS appearance automatically",
        category: "Appearance",
        keywords: ["theme", "system", "auto"],
        themeIcon: "system",
        action: () => {
          setTheme("system");
          closePalette();
        },
      },
    ];

    return [...quickActions, ...moduleCommands, ...themeCommands];
  }, [
    closePalette,
    onAddGroceryItem,
    onLogExpense,
    onLogHealthMetrics,
    onLogWorkout,
    onNewGoal,
    onNewHabit,
    onNewJournalEntry,
    onNewTask,
    onNewTimeBlock,
    onPlanMeal,
    onQuickNote,
    router,
    setTheme,
  ]);

  const filteredCommands = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return commands;

    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(normalized) ||
        cmd.subtitle.toLowerCase().includes(normalized) ||
        cmd.category.toLowerCase().includes(normalized) ||
        cmd.keywords.some((kw) => kw.includes(normalized)),
    );
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [onOpenChange, open]);

  // Sync open prop with native <dialog>.showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery("");
      setSelectedIndex(0);
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light dismiss + native close sync
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onOpenChange(false);
    };
    dialog.addEventListener("close", handleClose);

    if ("closedBy" in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener("close", handleClose);
    }

    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onOpenChange]);

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (filteredCommands.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredCommands.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filteredCommands[selectedIndex];
      target?.action();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl p-0 backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
    >
      <h1 id={titleId} className="sr-only">
        Command Palette
      </h1>

      {/* Search Header */}
      <div className="flex items-center gap-2.5 px-3.5 h-12 border-b border-[var(--border-subtle)]">
        <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        <input
          ref={inputRef}
          id="command-palette-search"
          name="command-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="Jump to a module or switch theme…"
          aria-label="Search commands"
          autoFocus
          className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="button"
          onClick={closePalette}
          aria-label="Close command palette"
          className="flex items-center justify-center w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Results */}
      <div className="max-h-[60vh] overflow-y-auto p-2">
        {filteredCommands.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            No matching modules or actions for &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <ul role="listbox" aria-label="Available commands" className="space-y-0.5">
            {filteredCommands.map((cmd, index) => {
              const selected = index === selectedIndex;
              return (
                <li key={cmd.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={cmd.action}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      selected
                        ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="flex items-center justify-center w-7 h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)] shrink-0">
                        {cmd.iconKey ? (
                          <ModuleIcon icon={cmd.iconKey} className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "new-task" ? (
                          <Plus className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "new-block" ? (
                          <CalendarPlus className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "new-habit" ? (
                          <Flame className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "new-goal" ? (
                          <Target className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "log-expense" ? (
                          <Wallet className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "log-workout" ? (
                          <Dumbbell className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "log-metrics" ? (
                          <HeartPulse className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "add-grocery" ? (
                          <ShoppingBasket className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "plan-meal" ? (
                          <Utensils className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "new-journal" ? (
                          <BookOpen className="w-3.5 h-3.5" />
                        ) : cmd.actionIcon === "quick-note" ? (
                          <StickyNote className="w-3.5 h-3.5" />
                        ) : cmd.themeIcon === "light" ? (
                          <Sun className="w-3.5 h-3.5" />
                        ) : cmd.themeIcon === "dark" ? (
                          <Moon className="w-3.5 h-3.5" />
                        ) : (
                          <Laptop className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[var(--text-primary)] truncate">
                          {cmd.label}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] truncate">
                          {cmd.subtitle}
                        </span>
                      </span>
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      {cmd.badge && (
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)]">
                          {cmd.badge}
                        </span>
                      )}
                      {selected && (
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer keyboard hints */}
      <div className="flex items-center justify-between px-3.5 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-app)] text-[11px] text-[var(--text-muted)] rounded-b-xl">
        <div className="flex items-center gap-3">
          <span>
            <kbd className="font-mono px-1 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              ↑↓
            </kbd>{" "}
            navigate
          </span>
          <span>
            <kbd className="font-mono px-1 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              ↵
            </kbd>{" "}
            open
          </span>
          <span>
            <kbd className="font-mono px-1 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              esc
            </kbd>{" "}
            close
          </span>
        </div>
        <span>13 modules</span>
      </div>
    </dialog>
  );
}
