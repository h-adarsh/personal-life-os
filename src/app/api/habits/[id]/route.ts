import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteHabitForUser,
  updateHabitForUser,
} from "@/lib/services/habits";
import { updateHabitSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateHabitSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const habit = await updateHabitForUser(user.id, id, parsed.data);
    return NextResponse.json({ habit });
  } catch (error) {
    return handleApiError(error, "PATCH /api/habits/[id]");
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
    const deletedId = await deleteHabitForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/habits/[id]");
  }
}
