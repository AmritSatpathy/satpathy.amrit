"use client";

import { useState } from "react";
import { DEFAULT_CONFIG, type SimConfig } from "@/lib/sim/types";
import { useSimulation } from "./use-simulation";
import { SimControls } from "./sim-controls";
import { WorkerGrid } from "./worker-grid";
import { MetricsPanel } from "./metrics-panel";
import { StrategyComparison } from "./strategy-comparison";
import { Button } from "@/components/ui/button";

/** Named example scenarios that set illustrative parameter combinations. */
const scenarios: { name: string; blurb: string; patch: Partial<SimConfig> }[] = [
  {
    name: "High sharing",
    blurb: "Few prefixes, lots of reuse — cache-aware routing shines.",
    patch: { prefixFamilies: 4, prefixSimilarity: 0.9, cacheCapacity: 4, strategy: "prefix-cache" }
  },
  {
    name: "Low sharing",
    blurb: "Many distinct prefixes — caching barely helps; balance load.",
    patch: { prefixFamilies: 24, prefixSimilarity: 0.2, strategy: "least-loaded" }
  },
  {
    name: "Hot prefix, tight cache",
    blurb: "Popular prefixes but small caches — eviction pressure.",
    patch: { prefixFamilies: 6, prefixSimilarity: 0.85, cacheCapacity: 1, strategy: "hybrid" }
  },
  {
    name: "Balanced hybrid",
    blurb: "The default: weigh cache affinity against current load.",
    patch: { ...DEFAULT_CONFIG }
  }
];

export function KvRoutingLab() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const sim = useSimulation(config);

  const progress =
    config.requestCount > 0
      ? Math.min(100, Math.round((sim.metrics.completed / config.requestCount) * 100))
      : 0;

  return (
    <div className="space-y-8">
      {/* Transport controls */}
      <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-border bg-surface p-3">
        {sim.playing ? (
          <Button size="sm" onClick={sim.pause}>Pause</Button>
        ) : (
          <Button size="sm" onClick={sim.play} disabled={sim.done}>Play</Button>
        )}
        <Button size="sm" variant="secondary" onClick={sim.step} disabled={sim.done}>Step</Button>
        <Button size="sm" variant="secondary" onClick={sim.runToEnd} disabled={sim.done}>Run to end</Button>
        <Button size="sm" variant="ghost" onClick={sim.reset}>Reset</Button>

        <label className="ml-auto flex items-center gap-2 text-xs text-muted">
          speed
          <input
            type="range"
            min={1}
            max={32}
            value={sim.speed}
            onChange={(e) => sim.setSpeed(Number(e.target.value))}
            className="w-24 accent-[var(--accent)]"
            aria-label="Simulation speed"
          />
          <span className="font-mono text-ink">{sim.speed}×</span>
        </label>

        <div className="flex w-full items-center gap-3 pt-1">
          <span className="font-mono text-xs text-subtle">tick {sim.tick}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono text-xs text-subtle">{progress}%</span>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* Controls */}
        <aside className="order-2 lg:order-1">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-subtle">
            Parameters
          </h2>
          <SimControls config={config} onChange={setConfig} disabled={sim.playing} />

          <h3 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wider text-subtle">
            Scenarios
          </h3>
          <div className="space-y-2">
            {scenarios.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => setConfig((c) => ({ ...c, ...s.patch }))}
                className="w-full rounded-[var(--radius-md)] border border-border p-2.5 text-left transition-colors hover:border-accent"
              >
                <span className="text-sm font-medium text-ink">{s.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{s.blurb}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Visualization + metrics */}
        <div className="order-1 space-y-8 lg:order-2">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">
              Live metrics
            </h2>
            <MetricsPanel metrics={sim.metrics} />
          </section>

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">
              Workers
            </h2>
            <WorkerGrid workers={sim.workers} families={config.prefixFamilies} />
          </section>

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">
              Strategy comparison
            </h2>
            <StrategyComparison config={config} />
          </section>
        </div>
      </div>

      {/* Assumptions */}
      <section className="rounded-[var(--radius-lg)] border border-border bg-surface-2/50 p-5">
        <h2 className="text-sm font-semibold text-ink">Simulation assumptions</h2>
        <ul className="mt-2 space-y-1 text-sm text-muted">
          <li>• Discrete-time, single-queue-per-worker model; one request in service at a time.</li>
          <li>• A cache hit skips the full prefill cost of the shared prefix; decode cost always applies.</li>
          <li>• Prefix families approximate shared prompts; popularity is skewed toward low-id families.</li>
          <li>• Costs are relative units scaled into ticks — not calibrated to any GPU.</li>
          <li>• Deterministic: a given seed and parameter set always reproduces the same run.</li>
        </ul>
      </section>
    </div>
  );
}
