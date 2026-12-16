import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteTransactionForUser,
  updateTransactionForUser,
} from "@/lib/services/finance";
import { updateTransactionSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateTransactionSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const transaction = await updateTransactionForUser(user.id, id, parsed.data);
    return NextResponse.json({ transaction });
  } catch (error) {
    return handleApiError(error, "PATCH /api/finance/transactions/[id]");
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
    const deletedId = await deleteTransactionForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/finance/transactions/[id]");
  }
}
