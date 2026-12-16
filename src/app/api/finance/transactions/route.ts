import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { createTransactionForUser } from "@/lib/services/finance";
import { createTransactionSchema } from "@/lib/validators/phase3";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createTransactionSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const transaction = await createTransactionForUser(user.id, parsed.data);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/finance/transactions");
  }
}
