import type { Metadata } from "next";
import { FitnessWorkspace } from "@/components/fitness/FitnessWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import { getFitnessDayData } from "@/lib/services/fitness";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const metadata: Metadata = {
  title: "Fitness",
};

export const dynamic = "force-dynamic";

export default async function FitnessPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { date } = await searchParams;
  const parsedDate = date ? istDateKeySchema.safeParse(date) : null;
  const targetDateKey = parsedDate?.success ? parsedDate.data : getISTDateKey();

  const initialData = await getFitnessDayData(session.user.id, targetDateKey);

  return <FitnessWorkspace initialData={initialData} />;
}
