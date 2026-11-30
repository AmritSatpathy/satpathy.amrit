"use client";

import { useMemo } from "react";
import { runSim, STRATEGIES } from "@/lib/sim/engine";
import type { SimConfig, RoutingStrategy } from "@/lib/sim/types";

const labels: Record<RoutingStrategy, string> = {
  "round-robin": "Round robin",
  random: "Random",
  "least-loaded": "Least loaded",
  "prefix-cache": "Prefix-cache",
  hybrid: "Hybrid"
};

/**
 * Runs every strategy to completion with the current config and tabulates the
 * headline metrics so trade-offs are directly comparable. Uses the pure engine
 * (cheap) and memoizes on config.
 */
export function StrategyComparison({ config }: { config: SimConfig }) {
  const rows = useMemo(
    () =>
      STRATEGIES.map((s) => ({
        strategy: s,
        m: runSim({ ...config, strategy: s }).metrics
      })),
    [config]
  );

  const best = {
    hit: Math.max(...rows.map((r) => r.m.cacheHitRate)),
    latency: Math.min(...rows.map((r) => r.m.avgLatency)),
    imbalance: Math.min(...rows.map((r) => r.m.loadImbalance))
  };

  const pct = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-subtle">
            <th className="py-2 pr-4 font-medium">Strategy</th>
            <th className="py-2 pr-4 font-medium">Cache hit</th>
            <th className="py-2 pr-4 font-medium">Avg latency</th>
            <th className="py-2 pr-4 font-medium">P95</th>
            <th className="py-2 pr-4 font-medium">Imbalance</th>
            <th className="py-2 font-medium">Throughput</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ strategy, m }) => (
            <tr
              key={strategy}
              className={strategy === config.strategy ? "bg-accent/5" : undefined}
            >
              <td className="py-2 pr-4 font-medium text-ink">
                {labels[strategy]}
                {strategy === config.strategy && (
                  <span className="ml-2 text-xs text-accent">active</span>
                )}
              </td>
              <td className={cellCls(m.cacheHitRate === best.hit)}>{pct(m.cacheHitRate)}</td>
              <td className={cellCls(m.avgLatency === best.latency)}>{m.avgLatency.toFixed(1)}</td>
              <td className="py-2 pr-4 text-muted">{m.p95Latency.toFixed(0)}</td>
              <td className={cellCls(m.loadImbalance === best.imbalance)}>
                {m.loadImbalance.toFixed(2)}×
              </td>
              <td className="py-2 text-muted">{m.throughput.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-subtle">
        Best value in each column is highlighted. Note how pure cache-affinity can
        win hit rate while losing on load imbalance.
      </p>
    </div>
  );
}

function cellCls(isBest: boolean): string {
  return isBest ? "py-2 pr-4 font-medium text-accent" : "py-2 pr-4 text-muted";
}
