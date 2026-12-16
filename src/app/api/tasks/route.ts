import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  createTaskForUser,
  listTasksForUser,
} from "@/lib/services/execution";
import { createTaskSchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const items = await listTasksForUser(user.id);
    return NextResponse.json({ tasks: items });
  } catch (error) {
    return handleApiError(error, "GET /api/tasks");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createTaskSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const created = await createTaskForUser(user.id, parsed.data);
    return NextResponse.json({ task: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/tasks");
  }
}
