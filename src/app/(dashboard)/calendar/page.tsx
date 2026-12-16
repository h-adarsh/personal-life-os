import type { Metadata } from "next";
import { CalendarWorkspace } from "@/components/calendar/CalendarWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import {
  getISTDateKey,
  getISTMonthGrid,
  getISTMonthKey,
} from "@/lib/date";
import { getCalendarDataForRange } from "@/lib/services/calendar";

export const metadata: Metadata = {
  title: "Calendar",
};

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const todayKey = getISTDateKey();
  const initialMonthKey = getISTMonthKey(todayKey);
  const grid = getISTMonthGrid(initialMonthKey);
  const initialData = await getCalendarDataForRange(
    session.user.id,
    grid.startKey,
    grid.endKey,
  );

  return (
    <CalendarWorkspace
      initialData={initialData}
      initialMonthKey={initialMonthKey}
    />
  );
}
