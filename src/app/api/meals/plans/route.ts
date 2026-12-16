import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { upsertMealPlanForUser } from "@/lib/services/meals";
import { upsertMealPlanSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, upsertMealPlanSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await upsertMealPlanForUser(user.id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/meals/plans");
  }
}
