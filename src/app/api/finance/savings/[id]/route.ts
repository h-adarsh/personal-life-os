import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteSavingsGoalForUser,
  updateSavingsGoalForUser,
} from "@/lib/services/finance";
import { updateSavingsGoalSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateSavingsGoalSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const savingsGoal = await updateSavingsGoalForUser(
      user.id,
      id,
      parsed.data,
    );
    return NextResponse.json({ savingsGoal });
  } catch (error) {
    return handleApiError(error, "PATCH /api/finance/savings/[id]");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const deletedId = await deleteSavingsGoalForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/finance/savings/[id]");
  }
}
