import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { completeAllRoutineStepsForUser } from "@/lib/services/routines";
import { completeAllRoutineStepsSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { id } = await context.params;
    const parsed = await parseJsonBody(request, completeAllRoutineStepsSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await completeAllRoutineStepsForUser(user.id, {
      routineId: id,
      logDate: parsed.data.logDate,
      isCompleted: parsed.data.isCompleted ?? true,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/routines/[id]/complete-all");
  }
}
