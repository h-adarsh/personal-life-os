import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createRecipeForUser } from "@/lib/services/meals";
import { createRecipeSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createRecipeSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const recipe = await createRecipeForUser(user.id, parsed.data);
    return NextResponse.json({ recipe }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/meals/recipes");
  }
}
