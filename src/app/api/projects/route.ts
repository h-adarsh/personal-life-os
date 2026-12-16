import { NextResponse } from "next/server";
import { db } from "@/db";
import { projects } from "@/db/schema/tasks";
import {
  handleApiError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  listProjectsForUser,
  serializeProject,
} from "@/lib/services/execution";
import { createProjectSchema } from "@/lib/validators/phase1";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get("archived") !== "false";

    const items = await listProjectsForUser(user.id, includeArchived);
    return NextResponse.json({ projects: items });
  } catch (error) {
    return handleApiError(error, "GET /api/projects");
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const parsed = await parseJsonBody(request, createProjectSchema);
    if (parsed.errorResponse) return parsed.errorResponse;

    const [created] = await db
      .insert(projects)
      .values({
        userId: user.id,
        name: parsed.data.name,
        color: parsed.data.color,
        icon: parsed.data.icon ?? null,
      })
      .returning();

    if (!created) {
      return NextResponse.json(
        { error: "Failed to create project." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { project: serializeProject(created) },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error, "POST /api/projects");
  }
}
