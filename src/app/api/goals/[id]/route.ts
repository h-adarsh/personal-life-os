import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { goals } from "@/db/schema/goals";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { updateGoalForUser } from "@/lib/services/goals";
import { updateGoalSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateGoalSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const goal = await updateGoalForUser(user.id, id, parsed.data);
    return NextResponse.json({ goal });
  } catch (error) {
    return handleApiError(error, "PATCH /api/goals/[id]");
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
    const [deleted] = await db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
      .returning({ id: goals.id });

    if (!deleted) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (error) {
    return handleApiError(error, "DELETE /api/goals/[id]");
  }
}
