import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createSavingsGoalForUser } from "@/lib/services/finance";
import { createSavingsGoalSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createSavingsGoalSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const savingsGoal = await createSavingsGoalForUser(user.id, parsed.data);
    return NextResponse.json({ savingsGoal }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/finance/savings");
  }
}
