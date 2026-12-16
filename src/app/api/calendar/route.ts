import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import {
  getISTDateKey,
  getISTMonthGrid,
  getISTMonthKey,
} from "@/lib/date";
import { getCalendarDataForRange } from "@/lib/services/calendar";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const defaultGrid = getISTMonthGrid(getISTMonthKey(getISTDateKey()));
    const rawStart = searchParams.get("start") ?? defaultGrid.startKey;
    const rawEnd = searchParams.get("end") ?? defaultGrid.endKey;

    const parsedStart = istDateKeySchema.safeParse(rawStart);
    const parsedEnd = istDateKeySchema.safeParse(rawEnd);

    if (!parsedStart.success || !parsedEnd.success) {
      return NextResponse.json(
        { error: "start and end query parameters must be valid YYYY-MM-DD dates." },
        { status: 400 },
      );
    }

    if (parsedEnd.data < parsedStart.data) {
      return NextResponse.json(
        { error: "end date must be on or after start date." },
        { status: 400 },
      );
    }

    const data = await getCalendarDataForRange(
      user.id,
      parsedStart.data,
      parsedEnd.data,
    );

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/calendar");
  }
}
