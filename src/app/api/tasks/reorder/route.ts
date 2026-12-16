import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { reorderTasksForUser } from "@/lib/services/execution";
import { reorderTasksSchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, reorderTasksSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    await reorderTasksForUser(user.id, parsed.data.items);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "POST /api/tasks/reorder");
  }
}
