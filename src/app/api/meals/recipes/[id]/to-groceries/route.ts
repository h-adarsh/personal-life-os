import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import { addRecipeIngredientsToGroceryForUser } from "@/lib/services/meals";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const result = await addRecipeIngredientsToGroceryForUser(user.id, id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/meals/recipes/[id]/to-groceries");
  }
}
