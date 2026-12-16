import type { Metadata } from "next";
import { RoutinesWorkspace } from "@/components/routines/RoutinesWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import { getRoutinesDayData } from "@/lib/services/routines";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const metadata: Metadata = {
  title: "Routines",
};

export const dynamic = "force-dynamic";

export default async function RoutinesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { date } = await searchParams;
  const parsedDate = date ? istDateKeySchema.safeParse(date) : null;
  const targetDateKey = parsedDate?.success ? parsedDate.data : getISTDateKey();

  const initialData = await getRoutinesDayData(
    session.user.id,
    targetDateKey,
  );

  return <RoutinesWorkspace initialData={initialData} />;
}
