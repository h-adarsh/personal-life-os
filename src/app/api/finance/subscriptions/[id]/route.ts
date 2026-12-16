import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteSubscriptionForUser,
  updateSubscriptionForUser,
} from "@/lib/services/finance";
import { updateSubscriptionSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateSubscriptionSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const subscription = await updateSubscriptionForUser(
      user.id,
      id,
      parsed.data,
    );
    return NextResponse.json({ subscription });
  } catch (error) {
    return handleApiError(error, "PATCH /api/finance/subscriptions/[id]");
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
    const deletedId = await deleteSubscriptionForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/finance/subscriptions/[id]");
  }
}
