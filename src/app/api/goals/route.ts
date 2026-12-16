import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createGoalForUser, listGoalsForUser } from "@/lib/services/goals";
import { createGoalSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const goals = await listGoalsForUser(user.id);
    return NextResponse.json({ goals });
  } catch (error) {
    return handleApiError(error, "GET /api/goals");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createGoalSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const goal = await createGoalForUser(user.id, parsed.data);
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/goals");
  }
}
