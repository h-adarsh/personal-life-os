"use client";

import { Menu, Moon, Search, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ModuleIcon } from "@/components/layout/ModuleIcon";
import type { ShellUser } from "@/components/layout/Sidebar";
import {
  CURRENT_ACTIVE_PHASE,
  LIFE_OS_MODULES,
  MODULE_GROUPS,
} from "@/lib/modules";

interface MobileNavProps {
  user: ShellUser;
  onOpenCommandPalette: () => void;
}

export function MobileNav({ user, onOpenCommandPalette }: MobileNavProps) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const drawerId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentModule =
    LIFE_OS_MODULES.find((mod) =>
      mod.href === "/"
        ? pathname === "/"
        : pathname === mod.href || pathname.startsWith(`${mod.href}/`),
    ) ?? LIFE_OS_MODULES[0];

  const openDrawer = useCallback(async () => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller || dialog.open) return;

    dialog.showModal();

    if (!CSS.supports("scroll-initial-target", "nearest")) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }

    scroller.scrollTo({ left: 0, behavior: "auto" });
  }, []);

  const closeDrawer = useCallback(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller || !dialog.open) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 1);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold) {
          if (dialog.open) dialog.close();
          setDrawerOpen(false);
        } else if (entry.intersectionRatio >= 0.99) {
          setDrawerOpen(true);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 0.99] },
    );

    observer.observe(sheet);

    const handleCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    };

    let cleanupScrollListener: (() => void) | undefined;
    if (!CSS.supports("animation-timeline: scroll()")) {
      const onScroll = () => {
        const width = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
        dialog.style.setProperty("--drawer-backdrop", String(ratio));
      };
      scroller.addEventListener("scroll", onScroll, { passive: true });
      cleanupScrollListener = () =>
        scroller.removeEventListener("scroll", onScroll);
    }

    dialog.addEventListener("cancel", handleCancel);

    return () => {
      observer.disconnect();
      dialog.removeEventListener("cancel", handleCancel);
      cleanupScrollListener?.();
    };
  }, [closeDrawer]);

  // Close drawer automatically on navigation
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
      setDrawerOpen(false);
    }
  }, [pathname]);

  function isActiveRoute(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const quickBarModules = LIFE_OS_MODULES.filter((mod) => mod.mobileQuickBar);
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <>
      {/* Mobile Top Header (<768px) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between h-13 px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open navigation menu"
            aria-controls={drawerId}
            aria-expanded={drawerOpen}
            className="flex items-center justify-center w-9 h-9 -ml-1.5 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {currentModule?.name ?? "Life OS"}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open quick search"
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>
      </header>

      {/* Mobile Native <dialog> Navigation Drawer */}
      <dialog
        ref={dialogRef}
        id={drawerId}
        aria-label="Navigation drawer"
        className="mobile-drawer md:hidden"
        onClick={(event) => {
          if (sheetRef.current && !sheetRef.current.contains(event.target as Node)) {
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="mobile-drawer-scroller">
          <nav ref={sheetRef} className="mobile-drawer-sheet">
            <div className="flex items-center justify-between h-14 px-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center justify-center w-6 h-6 rounded-md bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] text-xs font-semibold">
                  L
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Life OS
                </span>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                autoFocus
                className="flex items-center justify-center w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-3 py-3 space-y-4">
              {MODULE_GROUPS.map((group) => {
                const items = LIFE_OS_MODULES.filter(
                  (mod) => mod.group === group,
                );
                return (
                  <div key={group}>
                    <div className="px-2 mb-1 text-[11px] font-medium tracking-wider uppercase text-[var(--text-muted)]/80">
                      {group}
                    </div>
                    <ul className="space-y-0.5">
                      {items.map((mod) => {
                        const active = isActiveRoute(mod.href);
                        return (
                          <li key={mod.id}>
                            <Link
                              href={mod.href}
                              prefetch={false}
                              onClick={closeDrawer}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-center justify-between h-9 px-2.5 rounded-md text-sm transition-colors ${
                                active
                                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium"
                                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <ModuleIcon
                                  icon={mod.id}
                                  className="w-4 h-4 shrink-0"
                                />
                                <span className="truncate">{mod.name}</span>
                              </span>
                              {mod.phase > CURRENT_ACTIVE_PHASE && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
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
            </div>

            <div className="p-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <Link
                href="/settings"
                prefetch={false}
                onClick={closeDrawer}
                className="min-w-0 flex-1 rounded-md px-2 py-1.5 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {user.email}
                </p>
              </Link>
              <button
                type="button"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                className="flex items-center justify-center w-9 h-9 rounded-md border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </nav>
        </div>
      </dialog>

      {/* Mobile Bottom Quick-Bar (<768px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5 h-14">
          {quickBarModules.map((mod) => {
            const active = isActiveRoute(mod.href);
            return (
              <li key={mod.id}>
                <Link
                  href={mod.href}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center h-full gap-0.5 text-[11px] transition-colors ${
                    active
                      ? "text-[var(--text-primary)] font-medium"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <ModuleIcon icon={mod.id} className="w-4 h-4" />
                  <span className="truncate max-w-16">
                    {mod.id === "planner"
                      ? "Planner"
                      : mod.id === "journal"
                        ? "Journal"
                        : mod.name}
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={openDrawer}
              className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Menu className="w-4 h-4" />
              <span>Modules</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
