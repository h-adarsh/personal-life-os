import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { DomainError } from "@/lib/services/execution";

export async function requireApiUser() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  return { user: session.user, errorResponse: null };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<
  { data: T; errorResponse: null } | { data: null; errorResponse: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      data: null,
      errorResponse: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid request payload.";
    return {
      data: null,
      errorResponse: NextResponse.json(
        { error: message, issues: parsed.error.issues },
        { status: 400 },
      ),
    };
  }

  return { data: parsed.data, errorResponse: null };
}

export function handleApiError(error: unknown, context: string): NextResponse {
  if (error instanceof DomainError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }
  console.error(`[API:${context}]`, error);
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 },
  );
}
