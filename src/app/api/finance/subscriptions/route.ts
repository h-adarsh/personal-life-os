import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createSubscriptionForUser } from "@/lib/services/finance";
import { createSubscriptionSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createSubscriptionSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const subscription = await createSubscriptionForUser(user.id, parsed.data);
    return NextResponse.json({ subscription }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/finance/subscriptions");
  }
}
