"use client";

import type { WorkerSnapshot } from "@/lib/sim/types";

/**
 * Visualizes each worker: its queue depth, cached prefix families, and
 * hit/miss/eviction counts. Deterministic rendering (cache contents are sorted)
 * so the view is stable frame to frame.
 */
export function WorkerGrid({
  workers,
  families
}: {
  workers: WorkerSnapshot[];
  families: number;
}) {
  const maxQueue = Math.max(4, ...workers.map((w) => w.queueLength));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {workers.map((w) => {
        const routed = w.cacheHits + w.cacheMisses;
        const hitRate = routed > 0 ? Math.round((w.cacheHits / routed) * 100) : 0;
        return (
          <div key={w.id} className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-semibold text-ink">
                worker {w.id}
              </span>
              <span className="text-xs text-subtle">{w.completed} done</span>
            </div>

            {/* Queue depth */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>queue</span>
                <span className="font-mono">{w.queueLength}</span>
              </div>
              <div className="mt-1 flex gap-0.5" aria-hidden>
                {Array.from({ length: maxQueue }).map((_, i) => (
                  <span
                    key={i}
                    className={
                      i < w.queueLength
                        ? "h-4 flex-1 rounded-[2px] bg-accent/70"
                        : "h-4 flex-1 rounded-[2px] bg-surface-2"
                    }
                  />
                ))}
              </div>
            </div>

            {/* Cache contents */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>cache</span>
                <span className="font-mono">
                  {hitRate}% hit · {w.evictions} evict
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {w.cache.length === 0 ? (
                  <span className="text-xs text-subtle">empty</span>
                ) : (
                  w.cache.map((f) => (
                    <span
                      key={f}
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-sm)] border border-border px-1 font-mono text-[10px] text-ink"
                      title={`prefix family ${f}`}
                      style={{
                        // Subtle hue per family for quick visual grouping.
                        borderColor: `hsl(${(f * 360) / Math.max(1, families)} 50% 50% / 0.5)`
                      }}
                    >
                      {f}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
