"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { signIn } from "@/lib/auth-client";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (result.error) {
        setError(result.error.message ?? "Invalid email or password.");
        setSubmitting(false);
        return;
      }

      window.location.assign("/");
    } catch {
      setError("Unable to sign in right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs space-y-5">
      <div className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
          Sign in to Life OS
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Single-owner personal workspace. Enter your credentials to continue.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--status-err-bg)] px-3 py-2 text-xs text-[var(--status-err)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@example.com"
            className="w-full h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full h-9 pl-3 pr-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{submitting ? "Signing in…" : "Sign in"}</span>
        </button>
      </form>

      <p className="text-center text-xs text-[var(--text-muted)]">
        First-time setup?{" "}
        <Link
          href="/register"
          className="font-medium text-[var(--text-primary)] hover:underline"
        >
          Claim owner account
        </Link>
      </p>
    </div>
  );
}
