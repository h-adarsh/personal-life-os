import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (session) {
      redirect("/");
    }
  } catch {
    // Allow auth pages to render if database has not been initialized yet
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[var(--bg-app)] text-[var(--text-primary)]">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-sm font-semibold tracking-tight">
            L
          </div>
          <span className="text-xs font-medium tracking-wider uppercase text-[var(--text-muted)]">
            Personal Life OS
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
