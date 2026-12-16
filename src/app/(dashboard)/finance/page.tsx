import type { Metadata } from "next";
import { FinanceWorkspace } from "@/components/finance/FinanceWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { getISTDateKey, getISTMonthKey } from "@/lib/date";
import { getFinanceMonthData } from "@/lib/services/finance";
import { yearMonthSchema } from "@/lib/validators/phase2";

export const metadata: Metadata = {
  title: "Finance",
};

export const dynamic = "force-dynamic";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { month } = await searchParams;
  const parsedMonth = month ? yearMonthSchema.safeParse(month) : null;
  const targetMonthKey = parsedMonth?.success
    ? parsedMonth.data
    : getISTMonthKey(getISTDateKey());

  const initialData = await getFinanceMonthData(
    session.user.id,
    targetMonthKey,
  );

  return <FinanceWorkspace initialData={initialData} />;
}
