"use client";

import { Activity, RefreshCw } from "lucide-react";
import { useState } from "react";

interface HealthPayload {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  database: {
    status: "connected" | "disconnected";
    latencyMs: number;
  };
}

interface SystemHealthBadgeProps {
  initialStatus: "ok" | "degraded";
  initialLatencyMs: number;
  initialUptimeSeconds: number;
}

export function SystemHealthBadge({
  initialStatus,
  initialLatencyMs,
  initialUptimeSeconds,
}: SystemHealthBadgeProps) {
  const [health, setHealth] = useState<HealthPayload>({
    status: initialStatus,
    uptimeSeconds: initialUptimeSeconds,
    database: {
      status: initialStatus === "ok" ? "connected" : "disconnected",
      latencyMs: initialLatencyMs,
    },
  });
  const [refreshing, setRefreshing] = useState(false);

  async function refreshHealth() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const data = (await response.json()) as HealthPayload;
      if (data && typeof data.status === "string") {
        setHealth(data);
      }
    } catch {
      setHealth((prev) => ({
        ...prev,
        status: "degraded",
        database: { ...prev.database, status: "disconnected" },
      }));
    } finally {
      setRefreshing(false);
    }
  }

  const healthy = health.status === "ok";

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs">
      <span
        className={`w-2 h-2 rounded-full ${
          healthy ? "bg-[var(--status-ok)]" : "bg-[var(--status-err)]"
        }`}
        aria-hidden="true"
      />
      <Activity className="w-3.5 h-3.5 text-[var(--text-muted)]" />
      <span className="font-medium text-[var(--text-primary)]">
        {healthy ? "System Healthy" : "Database Degraded"}
      </span>
      <span className="text-[var(--text-muted)] font-mono">
        {health.database.latencyMs.toFixed(1)} ms
      </span>
      <button
        type="button"
        onClick={refreshHealth}
        disabled={refreshing}
        aria-label="Refresh system health"
        title="Ping /api/health"
        className="ml-0.5 flex items-center justify-center w-5 h-5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
      >
        <RefreshCw
          className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
        />
      </button>
    </div>
  );
}
