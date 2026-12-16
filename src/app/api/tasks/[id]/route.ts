import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteTaskForUser,
  updateTaskForUser,
} from "@/lib/services/execution";
import { updateTaskSchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateTaskSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await updateTaskForUser(user.id, id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "PATCH /api/tasks/[id]");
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
    const deletedId = await deleteTaskForUser(user.id, id);

    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/tasks/[id]");
  }
}
