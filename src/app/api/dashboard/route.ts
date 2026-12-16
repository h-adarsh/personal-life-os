import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import { getHomeDashboardData } from "@/lib/services/dashboard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const data = await getHomeDashboardData(user.id);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/dashboard");
  }
}
