import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createWorkoutForUser } from "@/lib/services/fitness";
import { createWorkoutSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createWorkoutSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await createWorkoutForUser(user.id, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/fitness/workouts");
  }
}
