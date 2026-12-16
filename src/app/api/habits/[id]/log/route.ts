import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { toggleHabitLogForUser } from "@/lib/services/habits";
import { toggleHabitLogSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, toggleHabitLogSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const habit = await toggleHabitLogForUser(user.id, id, parsed.data);
    return NextResponse.json({ habit });
  } catch (error) {
    return handleApiError(error, "POST /api/habits/[id]/log");
  }
}
