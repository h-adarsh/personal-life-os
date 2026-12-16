import type { Metadata } from "next";
import { MealsWorkspace } from "@/components/meals/MealsWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey } from "@/lib/date";
import { getMealsWorkspaceData } from "@/lib/services/meals";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const metadata: Metadata = {
  title: "Meals & Groceries",
};

export const dynamic = "force-dynamic";

export default async function MealsPage({
  searchParams,
}: {
  searchParams: Promise<{ weekDate?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { weekDate } = await searchParams;
  const parsedDate = weekDate ? istDateKeySchema.safeParse(weekDate) : null;
  const anchorDateKey = parsedDate?.success
    ? parsedDate.data
    : getISTDateKey();

  const initialData = await getMealsWorkspaceData(
    session.user.id,
    anchorDateKey,
  );

  return <MealsWorkspace initialData={initialData} />;
}
