import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { toggleRoutineStepForUser } from "@/lib/services/routines";
import { toggleRoutineStepSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, toggleRoutineStepSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await toggleRoutineStepForUser(user.id, {
      routineId: id,
      ...parsed.data,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/routines/[id]/steps/toggle");
  }
}
