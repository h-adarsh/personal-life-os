import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createMilestoneForGoal } from "@/lib/services/goals";
import { createMilestoneSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, createMilestoneSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const goal = await createMilestoneForGoal(user.id, id, parsed.data);
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/goals/[id]/milestones");
  }
}
