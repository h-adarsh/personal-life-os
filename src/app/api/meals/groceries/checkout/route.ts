import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { checkoutGroceriesToFinanceForUser } from "@/lib/services/meals";
import { checkoutGroceriesSchema } from "@/lib/validators/phase4";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, checkoutGroceriesSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const result = await checkoutGroceriesToFinanceForUser(
      user.id,
      parsed.data,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/meals/groceries/checkout");
  }
}
