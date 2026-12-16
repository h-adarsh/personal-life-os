import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import {
  getAnalyticsDashboardData,
  type AnalyticsWindowDays,
} from "@/lib/services/analytics";
import { analyticsWindowSchema } from "@/lib/validators/phase5";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawWindow = searchParams.get("window") ?? "30";
    const parsedWindow = analyticsWindowSchema.safeParse(rawWindow);

    if (!parsedWindow.success) {
      return NextResponse.json(
        { error: "Window must be 7, 30, or 90 days." },
        { status: 400 },
      );
    }

    const windowDays = Number(parsedWindow.data) as AnalyticsWindowDays;
    const data = await getAnalyticsDashboardData(user.id, windowDays);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/analytics");
  }
}
