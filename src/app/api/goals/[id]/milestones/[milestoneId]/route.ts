import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteMilestoneForGoal,
  updateMilestoneForGoal,
} from "@/lib/services/goals";
import { updateMilestoneSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; milestoneId: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id, milestoneId } = await context.params;
    const parsed = await parseJsonBody(request, updateMilestoneSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const goal = await updateMilestoneForGoal(
      user.id,
      id,
      milestoneId,
      parsed.data,
    );
    return NextResponse.json({ goal });
  } catch (error) {
    return handleApiError(
      error,
      "PATCH /api/goals/[id]/milestones/[milestoneId]",
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; milestoneId: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id, milestoneId } = await context.params;
    const goal = await deleteMilestoneForGoal(user.id, id, milestoneId);
    return NextResponse.json({ goal });
  } catch (error) {
    return handleApiError(
      error,
      "DELETE /api/goals/[id]/milestones/[milestoneId]",
    );
  }
}
