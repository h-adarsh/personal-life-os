import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { getISTDateKey } from "@/lib/date";
import {
  createTimeBlockForUser,
  listTimeBlocksForDate,
  listUnscheduledPriorityTasks,
} from "@/lib/services/execution";
import {
  createTimeBlockSchema,
  istDateKeySchema,
} from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawDate = searchParams.get("date") ?? getISTDateKey();
    const parsedDate = istDateKeySchema.safeParse(rawDate);

    if (!parsedDate.success) {
      return NextResponse.json(
        { error: parsedDate.error.issues[0]?.message ?? "Invalid date." },
        { status: 400 },
      );
    }

    const blockDate = parsedDate.data;
    const [blocks, unscheduledTasks] = await Promise.all([
      listTimeBlocksForDate(user.id, blockDate),
      listUnscheduledPriorityTasks(user.id, blockDate),
    ]);

    return NextResponse.json({
      date: blockDate,
      blocks,
      unscheduledTasks,
    });
  } catch (error) {
    return handleApiError(error, "GET /api/time-blocks");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createTimeBlockSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const block = await createTimeBlockForUser(user.id, parsed.data);
    return NextResponse.json({ block }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/time-blocks");
  }
}
