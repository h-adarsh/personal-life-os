"use client";

import { useState, type ReactNode } from "react";
import {
  QuickGoalModal,
  QuickHabitModal,
} from "@/components/execution/Phase2QuickModals";
import {
  QuickHealthMetricsModal,
  QuickTransactionModal,
  QuickWorkoutModal,
} from "@/components/execution/Phase3QuickModals";
import {
  QuickGroceryModal,
  QuickMealPlanModal,
} from "@/components/execution/Phase4QuickModals";
import { QuickJournalModal } from "@/components/execution/Phase5QuickModals";
import {
  QuickTaskModal,
  QuickTimeBlockModal,
} from "@/components/execution/QuickCreateModals";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { MobileNav } from "@/components/layout/MobileNav";
import { Sidebar, type ShellUser } from "@/components/layout/Sidebar";

interface AppShellProps {
  user: ShellUser;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickBlockOpen, setQuickBlockOpen] = useState(false);
  const [quickHabitOpen, setQuickHabitOpen] = useState(false);
  const [quickGoalOpen, setQuickGoalOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [quickWorkoutOpen, setQuickWorkoutOpen] = useState(false);
  const [quickMetricsOpen, setQuickMetricsOpen] = useState(false);
  const [quickGroceryOpen, setQuickGroceryOpen] = useState(false);
  const [quickMealOpen, setQuickMealOpen] = useState(false);
  const [quickJournalOpen, setQuickJournalOpen] = useState(false);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Sidebar
        user={user}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <MobileNav
          user={user}
          onOpenCommandPalette={() => setPaletteOpen(true)}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onNewTask={() => setQuickTaskOpen(true)}
        onNewTimeBlock={() => setQuickBlockOpen(true)}
        onNewHabit={() => setQuickHabitOpen(true)}
        onNewGoal={() => setQuickGoalOpen(true)}
        onLogExpense={() => setQuickExpenseOpen(true)}
        onLogWorkout={() => setQuickWorkoutOpen(true)}
        onLogHealthMetrics={() => setQuickMetricsOpen(true)}
        onAddGroceryItem={() => setQuickGroceryOpen(true)}
        onPlanMeal={() => setQuickMealOpen(true)}
        onNewJournalEntry={() => setQuickJournalOpen(true)}
        onQuickNote={() => setQuickNoteOpen(true)}
      />

      <QuickTaskModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
      />

      <QuickTimeBlockModal
        open={quickBlockOpen}
        onClose={() => setQuickBlockOpen(false)}
      />

      <QuickHabitModal
        open={quickHabitOpen}
        onClose={() => setQuickHabitOpen(false)}
      />

      <QuickGoalModal
        open={quickGoalOpen}
        onClose={() => setQuickGoalOpen(false)}
      />

      <QuickTransactionModal
        open={quickExpenseOpen}
        onClose={() => setQuickExpenseOpen(false)}
        defaultType="EXPENSE"
      />

      <QuickWorkoutModal
        open={quickWorkoutOpen}
        onClose={() => setQuickWorkoutOpen(false)}
      />

      <QuickHealthMetricsModal
        open={quickMetricsOpen}
        onClose={() => setQuickMetricsOpen(false)}
      />

      <QuickGroceryModal
        open={quickGroceryOpen}
        onClose={() => setQuickGroceryOpen(false)}
      />

      <QuickMealPlanModal
        open={quickMealOpen}
        onClose={() => setQuickMealOpen(false)}
      />

      <QuickJournalModal
        open={quickJournalOpen}
        onClose={() => setQuickJournalOpen(false)}
        defaultType="DAILY_REFLECTION"
      />

      <QuickJournalModal
        open={quickNoteOpen}
        onClose={() => setQuickNoteOpen(false)}
        defaultType="NOTE"
      />
    </div>
  );
}
