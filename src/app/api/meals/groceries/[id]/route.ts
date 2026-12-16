import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteGroceryItemForUser,
  updateGroceryItemForUser,
} from "@/lib/services/meals";
import { updateGroceryItemSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateGroceryItemSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const item = await updateGroceryItemForUser(user.id, id, parsed.data);
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "PATCH /api/meals/groceries/[id]");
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
    const deletedId = await deleteGroceryItemForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/meals/groceries/[id]");
  }
}
