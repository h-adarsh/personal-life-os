import { ArrowLeft, Layers } from "lucide-react";
import Link from "next/link";
import { ModuleIcon } from "@/components/layout/ModuleIcon";
import { LIFE_OS_MODULES, type ModuleIconKey } from "@/lib/modules";

interface ModuleStubCardProps {
  moduleId: ModuleIconKey;
  plannedCapabilities: string[];
}

export function ModuleStubCard({
  moduleId,
  plannedCapabilities,
}: ModuleStubCardProps) {
  const mod = LIFE_OS_MODULES.find((item) => item.id === moduleId);
  if (!mod) {
    throw new Error(`Unknown module id: ${moduleId}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>{mod.group}</span>
          <span>/</span>
          <span className="font-mono">Phase {mod.phase}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <ModuleIcon icon={mod.id} className="w-5 h-5 text-[var(--text-muted)]" />
            <span>{mod.name}</span>
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
            <Layers className="w-3.5 h-3.5" />
            <span>Module coming in Phase {mod.phase}</span>
          </span>
        </div>
      </header>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
            <ModuleIcon icon={mod.id} className="w-5 h-5" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-medium text-[var(--text-primary)]">
              Module coming in Phase {mod.phase}
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {mod.description} This route is wired into the Life OS navigation
              shell and ready for Phase {mod.phase} schema and UI modules.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Planned Scope
            </p>
            <ul className="space-y-1.5">
              {plannedCapabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-sm text-[var(--text-muted)]"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--border-strong)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
