import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { getISTDateKey } from "@/lib/date";
import {
  deleteRoutineForUser,
  updateRoutineForUser,
} from "@/lib/services/routines";
import { istDateKeySchema } from "@/lib/validators/phase1";
import { updateRoutineSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const rawDate = searchParams.get("date") ?? getISTDateKey();
    const parsedDate = istDateKeySchema.safeParse(rawDate);
    const dateKey = parsedDate.success ? parsedDate.data : getISTDateKey();

    const parsed = await parseJsonBody(request, updateRoutineSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const routine = await updateRoutineForUser(
      user.id,
      id,
      parsed.data,
      dateKey,
    );
    return NextResponse.json({ routine });
  } catch (error) {
    return handleApiError(error, "PATCH /api/routines/[id]");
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
    const deletedId = await deleteRoutineForUser(user.id, id);
    return NextResponse.json({ deletedId });
  } catch (error) {
    return handleApiError(error, "DELETE /api/routines/[id]");
  }
}
