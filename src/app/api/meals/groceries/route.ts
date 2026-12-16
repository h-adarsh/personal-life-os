import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createGroceryItemForUser } from "@/lib/services/meals";
import { createGroceryItemSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createGroceryItemSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const item = await createGroceryItemForUser(user.id, parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/meals/groceries");
  }
}
