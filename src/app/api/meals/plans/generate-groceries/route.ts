import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { generateWeekGroceriesForUser } from "@/lib/services/meals";
import { generateWeekGroceriesSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, generateWeekGroceriesSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await generateWeekGroceriesForUser(
      user.id,
      parsed.data.weekStartDate,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/meals/plans/generate-groceries");
  }
}
