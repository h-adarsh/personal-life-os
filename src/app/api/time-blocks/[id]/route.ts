import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { timeBlocks } from "@/db/schema/planner";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { updateTimeBlockForUser } from "@/lib/services/execution";
import { updateTimeBlockSchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, updateTimeBlockSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await updateTimeBlockForUser(user.id, id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "PATCH /api/time-blocks/[id]");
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
      .delete(timeBlocks)
      .where(and(eq(timeBlocks.id, id), eq(timeBlocks.userId, user.id)))
      .returning({ id: timeBlocks.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Time block not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (error) {
    return handleApiError(error, "DELETE /api/time-blocks/[id]");
  }
}
