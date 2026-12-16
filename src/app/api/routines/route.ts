import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { getISTDateKey } from "@/lib/date";
import {
  createRoutineForUser,
  getRoutinesDayData,
} from "@/lib/services/routines";
import { istDateKeySchema } from "@/lib/validators/phase1";
import { createRoutineSchema } from "@/lib/validators/phase4";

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

    const data = await getRoutinesDayData(user.id, parsedDate.data);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/routines");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createRoutineSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const routine = await createRoutineForUser(user.id, parsed.data);
    return NextResponse.json({ routine }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/routines");
  }
}
