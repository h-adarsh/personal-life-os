"use client";

import {
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { ModuleIcon } from "@/components/layout/ModuleIcon";
import {
  CURRENT_ACTIVE_PHASE,
  LIFE_OS_MODULES,
  MODULE_GROUPS,
} from "@/lib/modules";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
}

interface SidebarProps {
  user: ShellUser;
  onOpenCommandPalette: () => void;
}

const SIDEBAR_STORAGE_KEY = "life-os:sidebar-collapsed";

export function Sidebar({ user, onOpenCommandPalette }: SidebarProps) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function isActiveRoute(href: string): boolean {
    const activeTarget = pendingHref ?? pathname;
    if (href === "/") return activeTarget === "/";
    return activeTarget === href || activeTarget.startsWith(`${href}/`);
  }

  const initials =
    user.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "LO";

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ease-out select-none ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      {/* Top workspace header */}
      <div
        className={`flex items-center h-14 px-3 border-b border-[var(--border-subtle)] ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        {!collapsed && (
          <Link
            href="/"
            prefetch={false}
            className="flex items-center gap-2.5 min-w-0 rounded-md px-1.5 py-1 hover:bg-[var(--bg-hover)] transition-colors"
          >
            <span className="flex items-center justify-center w-6 h-6 rounded-md bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-semibold tracking-tight shrink-0">
              L
            </span>
            <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
              Life OS
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex items-center justify-center w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Quick search / Command Palette trigger */}
      <div className="px-2.5 pt-3 pb-1">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette"
          title="Search modules and commands (Cmd/Ctrl + K)"
          className={`w-full flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors ${
            collapsed
              ? "justify-center h-9 px-0"
              : "justify-between h-8 px-2.5 text-xs"
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span className="truncate">Quick jump…</span>}
          </span>
          {!collapsed && (
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Grouped module navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {MODULE_GROUPS.map((group) => {
          const items = LIFE_OS_MODULES.filter((mod) => mod.group === group);
          return (
            <div key={group}>
              {!collapsed ? (
                <div className="px-2 mb-1 text-[11px] font-medium tracking-wider uppercase text-[var(--text-muted)]/80">
                  {group}
                </div>
              ) : (
                <div
                  className="mx-2 mb-1.5 border-t border-[var(--border-subtle)]"
                  aria-hidden="true"
                />
              )}

              <ul className="space-y-0.5">
                {items.map((mod) => {
                  const active = isActiveRoute(mod.href);
                  return (
                    <li key={mod.id}>
                      <Link
                        href={mod.href}
                        prefetch={false}
                        onClick={() => {
                          if (mod.href !== pathname) {
                            setPendingHref(mod.href);
                          }
                        }}
                        title={
                          collapsed
                            ? `${mod.name}${mod.phase > CURRENT_ACTIVE_PHASE ? ` (Phase ${mod.phase})` : ""}`
                            : undefined
                        }
                        aria-current={active ? "page" : undefined}
                        className={`group flex items-center rounded-md border text-[13px] transition-colors ${
                          collapsed
                            ? "justify-center h-9 px-0"
                            : "justify-between h-8 px-2"
                        } ${
                          active
                            ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium"
                            : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon
                            icon={mod.id}
                            className={`w-4 h-4 shrink-0 ${
                              active
                                ? "text-[var(--text-primary)]"
                                : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                            }`}
                          />
                          {!collapsed && (
                            <span className="truncate">{mod.name}</span>
                          )}
                        </span>

                        {!collapsed && mod.phase > CURRENT_ACTIVE_PHASE && (
                          <span className="ml-2 shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                            P{mod.phase}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom owner strip & theme toggle */}
      <div className="p-2.5 border-t border-[var(--border-subtle)]">
        <div
          className={`flex items-center ${
            collapsed ? "flex-col gap-2" : "justify-between gap-2"
          }`}
        >
          <Link
            href="/settings"
            prefetch={false}
            title={collapsed ? `${user.name} (${user.email})` : undefined}
            className={`flex items-center gap-2.5 min-w-0 rounded-md p-1 hover:bg-[var(--bg-hover)] transition-colors ${
              collapsed ? "justify-center" : "flex-1"
            }`}
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] shrink-0">
              {initials}
            </span>
            {!collapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block text-xs font-medium text-[var(--text-primary)] truncate">
                  {user.name}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] truncate">
                  {user.email}
                </span>
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex items-center justify-center w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
          >
            {isDark ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
