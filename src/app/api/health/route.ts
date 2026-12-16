import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { formatISTDateTime, toUTCISOString } from "@/lib/date";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  const now = new Date();

  try {
    await db.execute(sql`SELECT 1`);
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;

    return NextResponse.json(
      {
        status: "ok",
        uptimeSeconds: Math.floor(process.uptime()),
        timestampUtc: toUTCISOString(now),
        timestampIst: formatISTDateTime(now),
        database: {
          status: "connected",
          latencyMs,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    console.error("[HealthCheck] Database connectivity check failed:", error);

    return NextResponse.json(
      {
        status: "degraded",
        uptimeSeconds: Math.floor(process.uptime()),
        timestampUtc: toUTCISOString(now),
        timestampIst: formatISTDateTime(now),
        database: {
          status: "disconnected",
          latencyMs,
        },
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  }
}
