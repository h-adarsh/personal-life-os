import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import { getISTDateKey } from "@/lib/date";
import { getMealsWorkspaceData } from "@/lib/services/meals";
import { istDateKeySchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawDate = searchParams.get("weekDate") ?? getISTDateKey();
    const parsedDate = istDateKeySchema.safeParse(rawDate);

    if (!parsedDate.success) {
      return NextResponse.json(
        { error: parsedDate.error.issues[0]?.message ?? "Invalid weekDate." },
        { status: 400 },
      );
    }

    const data = await getMealsWorkspaceData(user.id, parsedDate.data);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/meals");
  }
}
