import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { upsertHealthMetricsForDate } from "@/lib/services/fitness";
import { upsertHealthMetricsSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, upsertHealthMetricsSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await upsertHealthMetricsForDate(user.id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/fitness/metrics");
  }
}
