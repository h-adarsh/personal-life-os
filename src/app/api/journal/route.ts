import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  createJournalEntryForUser,
  getJournalWorkspaceData,
} from "@/lib/services/journal";
import { createJournalEntrySchema } from "@/lib/validators/phase5";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const data = await getJournalWorkspaceData(user.id);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "GET /api/journal");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createJournalEntrySchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const entry = await createJournalEntryForUser(user.id, parsed.data);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/journal");
  }
}
