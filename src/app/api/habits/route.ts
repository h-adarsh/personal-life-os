import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  createHabitForUser,
  listHabitsForUser,
} from "@/lib/services/habits";
import { createHabitSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get("archived") !== "false";

    const items = await listHabitsForUser(user.id, { includeArchived });
    return NextResponse.json({ habits: items });
  } catch (error) {
    return handleApiError(error, "GET /api/habits");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createHabitSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const habit = await createHabitForUser(user.id, parsed.data);
    return NextResponse.json({ habit }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/habits");
  }
}
