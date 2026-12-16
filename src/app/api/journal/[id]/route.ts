import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  deleteJournalEntryForUser,
  updateJournalEntryForUser,
} from "@/lib/services/journal";
import { updateJournalEntrySchema } from "@/lib/validators/phase5";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateJournalEntrySchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const entry = await updateJournalEntryForUser(user.id, id, parsed.data);
    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error, "PATCH /api/journal/[id]");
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
    const deletedId = await deleteJournalEntryForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/journal/[id]");
  }
}
