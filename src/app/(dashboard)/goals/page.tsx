import type { Metadata } from "next";
import { GoalsWorkspace } from "@/components/goals/GoalsWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import { listTasksForUser } from "@/lib/services/execution";
import { listGoalsForUser } from "@/lib/services/goals";
import { listHabitsForUser } from "@/lib/services/habits";

export const metadata: Metadata = {
  title: "Goals",
};

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const [goals, tasks, habits] = await Promise.all([
    listGoalsForUser(session.user.id),
    listTasksForUser(session.user.id),
    listHabitsForUser(session.user.id, { includeArchived: false, windowDays: 30 }),
  ]);

  return (
    <GoalsWorkspace
      initialGoals={goals}
      initialTasks={tasks}
      initialHabits={habits}
      todayKey={getISTDateKey()}
    />
  );
}
