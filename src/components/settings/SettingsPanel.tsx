"use client";

import { Clock, Download, Laptop, Loader2, LogOut, Moon, ShieldCheck, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/auth-client";

interface SettingsPanelProps {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    createdAtIst: string;
  };
  timezoneLabel: string;
  currentIstTime: string;
}

export function SettingsPanel({
  user,
  timezoneLabel,
  currentIstTime,
}: SettingsPanelProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleExportBackup() {
    setExporting(true);
    setExportMessage(null);
    try {
      const response = await fetch("/api/export", { cache: "no-store" });
      if (!response.ok) {
        setExportMessage("Failed to generate backup.");
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = /filename="([^"]+)"/.exec(disposition);
      const filename = filenameMatch?.[1] ?? "life-os-backup.json";

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setExportMessage(`Downloaded ${filename}`);
    } catch {
      setExportMessage("Network error while exporting backup.");
    } finally {
      setExporting(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  }

  const activeTheme = mounted ? (theme ?? "system") : "system";

  return (
    <div className="space-y-6">
      {/* Owner Profile Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Owner Profile
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Single-owner workspace protected by Better Auth and{" "}
              <code className="font-mono text-[11px]">ALLOWED_OWNER_EMAIL</code>.
            </p>
          </div>
          <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--status-ok)]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Single-User Locked</span>
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Name</dt>
            <dd className="mt-1 text-sm font-medium text-[var(--text-primary)]">
              {user.name}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Email</dt>
            <dd className="mt-1 text-sm font-medium text-[var(--text-primary)] break-all">
              {user.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">User ID</dt>
            <dd className="mt-1 text-xs font-mono text-[var(--text-muted)] break-all">
              {user.id}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Account Created</dt>
            <dd className="mt-1 text-xs text-[var(--text-primary)]">
              {user.createdAtIst}
            </dd>
          </div>
        </dl>
      </section>

      {/* Appearance Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Appearance
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Choose a theme or follow your macOS system preference.
          </p>
        </div>

        <div
          role="group"
          aria-label="Color theme"
          className="grid grid-cols-3 gap-2 max-w-md"
        >
          {(
            [
              { value: "light", label: "Light", Icon: Sun },
              { value: "dark", label: "Dark", Icon: Moon },
              { value: "system", label: "System", Icon: Laptop },
            ] as const
          ).map(({ value, label, Icon }) => {
            const selected = activeTheme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                aria-pressed={selected}
                className={`flex items-center justify-center gap-2 h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  selected
                    ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Timezone Standard Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--text-muted)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Timezone Standard
          </h2>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {timezoneLabel}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              All timestamps are persisted in UTC in PostgreSQL and rendered in
              IST.
            </p>
          </div>
          <span className="self-start sm:self-auto text-xs font-mono px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
            {currentIstTime}
          </span>
        </div>
      </section>

      {/* Data & Backup Export Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Data &amp; Portable Backup
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Download a timestamped JSON snapshot across all 13 Life OS modules.
          </p>
          {exportMessage ? (
            <p className="text-xs font-medium text-[var(--status-ok)]">
              {exportMessage}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void handleExportBackup()}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60 transition-colors shrink-0"
        >
          {exporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>
            {exporting ? "Exporting…" : "Full Life OS JSON Backup Export"}
          </span>
        </button>
      </section>

      {/* Session / Sign Out Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Session
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Sign out of this browser session and return to the login gate.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--status-err)] hover:bg-[var(--status-err-bg)] disabled:opacity-60 transition-colors shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{signingOut ? "Signing out…" : "Sign out"}</span>
        </button>
      </section>
    </div>
  );
}
