import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import { getAuthenticatedSession } from "@/lib/auth-session";
import {
  getAnalyticsDashboardData,
  type AnalyticsWindowDays,
} from "@/lib/services/analytics";
import { analyticsWindowSchema } from "@/lib/validators/phase5";

export const metadata: Metadata = {
  title: "Analytics",
};

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ window?: string }>;
}) {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const { window } = await searchParams;
  const parsedWindow = analyticsWindowSchema.safeParse(window ?? "30");
  const windowDays = Number(
    parsedWindow.success ? parsedWindow.data : "30",
  ) as AnalyticsWindowDays;

  const initialData = await getAnalyticsDashboardData(
    session.user.id,
    windowDays,
  );

  return <AnalyticsWorkspace initialData={initialData} />;
}
