import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteWorkoutForUser,
  updateWorkoutForUser,
} from "@/lib/services/fitness";
import { updateWorkoutSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateWorkoutSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await updateWorkoutForUser(user.id, id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "PATCH /api/fitness/workouts/[id]");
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
    const deletedId = await deleteWorkoutForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/fitness/workouts/[id]");
  }
}
