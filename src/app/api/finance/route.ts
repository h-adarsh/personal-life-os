import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import { getISTDateKey, getISTMonthKey } from "@/lib/date";
import { getFinanceMonthData } from "@/lib/services/finance";
import { yearMonthSchema } from "@/lib/validators/phase2";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawMonth =
      searchParams.get("month") ?? getISTMonthKey(getISTDateKey());
    const parsedMonth = yearMonthSchema.safeParse(rawMonth);

    if (!parsedMonth.success) {
      return NextResponse.json(
        { error: parsedMonth.error.issues[0]?.message ?? "Invalid month." },
        { status: 400 },
      );
    }

    const data = await getFinanceMonthData(user.id, parsedMonth.data);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/finance");
  }
}
