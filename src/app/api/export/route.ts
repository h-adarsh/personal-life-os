import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/api-response";
import { getISTDateKey } from "@/lib/date";
import { buildFullLifeOSExport } from "@/lib/services/export";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse;

    const payload = await buildFullLifeOSExport(user.id);
    const dateKey = getISTDateKey();
    const json = JSON.stringify(payload, null, 2);

    return new NextResponse(json, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="life-os-backup-${dateKey}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "GET /api/export");
  }
}
