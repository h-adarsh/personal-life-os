export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading module"
      className="space-y-6 animate-pulse"
    >
      {/* Page Header Skeleton */}
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-[var(--bg-subtle)]" />
          <div className="h-6 w-48 rounded-md bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-8 w-28 rounded-lg bg-[var(--bg-subtle)]" />
      </div>

      {/* Summary Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-22 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5"
          >
            <div className="h-3 w-20 rounded bg-[var(--bg-subtle)]" />
            <div className="h-5 w-14 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      {/* Main Surface Skeleton */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="h-4 w-40 rounded bg-[var(--bg-subtle)]" />
        <div className="h-12 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]" />
        <div className="h-12 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]" />
        <div className="h-12 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]" />
      </div>
    </div>
  );
}
