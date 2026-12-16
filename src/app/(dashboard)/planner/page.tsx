import type { Metadata } from "next";
import { PlannerWorkspace } from "@/components/planner/PlannerWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import {
  listTimeBlocksForDate,
  listUnscheduledPriorityTasks,
} from "@/lib/services/execution";

export const metadata: Metadata = {
  title: "Daily Planner",
};

export const dynamic = "force-dynamic";

export default async function PlannerPage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const todayKey = getISTDateKey();
  const [blocks, unscheduledTasks] = await Promise.all([
    listTimeBlocksForDate(session.user.id, todayKey),
    listUnscheduledPriorityTasks(session.user.id, todayKey),
  ]);

  return (
    <PlannerWorkspace
      initialDate={todayKey}
      todayKey={todayKey}
      initialBlocks={blocks}
      initialUnscheduledTasks={unscheduledTasks}
    />
  );
}
