import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteBudgetForUser,
  upsertBudgetForUser,
} from "@/lib/services/finance";
import { upsertBudgetSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, upsertBudgetSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const budget = await upsertBudgetForUser(user.id, parsed.data);
    return NextResponse.json({ budget });
  } catch (error) {
    return handleApiError(error, "POST /api/finance/budgets");
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Budget id is required." },
        { status: 400 },
      );
    }

    const deletedId = await deleteBudgetForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/finance/budgets");
  }
}
