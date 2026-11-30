"use client";

import type { SimMetrics } from "@/lib/sim/types";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface p-3">
      <p className="text-xs text-subtle">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold text-ink">{value}</p>
      {hint && <p className="text-[11px] text-subtle">{hint}</p>}
    </div>
  );
}

/** Live, simulated metrics. Labelled clearly as simulated, not real benchmarks. */
export function MetricsPanel({ metrics }: { metrics: SimMetrics }) {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Cache hit rate" value={pct(metrics.cacheHitRate)} />
        <Stat label="Prefill saved" value={pct(metrics.prefillSaved)} hint="of routed requests" />
        <Stat label="Throughput" value={`${metrics.throughput.toFixed(2)}/tick`} />
        <Stat label="Avg queue" value={metrics.avgQueueLength.toFixed(2)} />
        <Stat label="Avg latency" value={`${metrics.avgLatency.toFixed(1)}`} hint="ticks" />
        <Stat label="P95 latency" value={`${metrics.p95Latency.toFixed(0)}`} hint="ticks" />
        <Stat label="Utilization" value={pct(metrics.avgUtilization)} />
        <Stat label="Load imbalance" value={`${metrics.loadImbalance.toFixed(2)}×`} hint="max/mean busy" />
      </div>
      <p className="mt-3 text-xs text-subtle">
        Simulated metrics from a deterministic model — illustrative, not real GPU
        benchmarks. {metrics.completed} requests completed in {metrics.totalTicks} ticks.
      </p>
    </div>
  );
}
