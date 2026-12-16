import type { Metadata } from "next";
import { HabitsWorkspace } from "@/components/habits/HabitsWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import { listGoalOptionsForUser } from "@/lib/services/goals";
import { listHabitsForUser } from "@/lib/services/habits";

export const metadata: Metadata = {
  title: "Habits",
};

export const dynamic = "force-dynamic";

export default async function HabitsPage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const [habits, goals] = await Promise.all([
    listHabitsForUser(session.user.id, { includeArchived: true, windowDays: 90 }),
    listGoalOptionsForUser(session.user.id),
  ]);

  return (
    <HabitsWorkspace
      initialHabits={habits}
      initialGoals={goals}
      todayKey={getISTDateKey()}
    />
  );
}
