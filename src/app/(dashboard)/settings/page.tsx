import type { Metadata } from "next";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { getAuthenticatedSession } from "@/lib/auth-session";
import { IST_TIMEZONE, formatISTDateTime, formatISTTime } from "@/lib/date";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getAuthenticatedSession();

  if (!session) {
    return null;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-[var(--border-subtle)] pb-5 space-y-1">
        <div className="text-xs text-[var(--text-muted)]">
          Reflection &amp; Insights / Settings
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
      </header>

      <SettingsPanel
        user={{
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          emailVerified: session.user.emailVerified,
          createdAtIst: formatISTDateTime(session.user.createdAt),
        }}
        timezoneLabel={`${IST_TIMEZONE} (IST · UTC+05:30)`}
        currentIstTime={`${formatISTTime(new Date())} IST`}
      />
    </div>
  );
}
