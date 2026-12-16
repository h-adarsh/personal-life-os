import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteRecipeForUser,
  updateRecipeForUser,
} from "@/lib/services/meals";
import { updateRecipeSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateRecipeSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const recipe = await updateRecipeForUser(user.id, id, parsed.data);
    return NextResponse.json({ recipe });
  } catch (error) {
    return handleApiError(error, "PATCH /api/meals/recipes/[id]");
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
    const deletedId = await deleteRecipeForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/meals/recipes/[id]");
  }
}
