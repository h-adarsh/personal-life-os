import type { Metadata } from "next";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import {
  listProjectsForUser,
  listTasksForUser,
} from "@/lib/services/execution";
import { listGoalOptionsForUser } from "@/lib/services/goals";

export const metadata: Metadata = {
  title: "Tasks",
};

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const [projects, tasks, goals] = await Promise.all([
    listProjectsForUser(session.user.id, true),
    listTasksForUser(session.user.id),
    listGoalOptionsForUser(session.user.id),
  ]);

  return (
    <TasksWorkspace
      initialProjects={projects}
      initialTasks={tasks}
      initialGoals={goals}
      todayKey={getISTDateKey()}
    />
  );
}
