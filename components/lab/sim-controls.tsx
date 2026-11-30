"use client";

import type { SimConfig, RoutingStrategy, EvictionPolicy } from "@/lib/sim/types";
import { STRATEGIES } from "@/lib/sim/engine";
import { cn } from "@/lib/cn";

const strategyLabels: Record<RoutingStrategy, string> = {
  "round-robin": "Round robin",
  random: "Random",
  "least-loaded": "Least loaded",
  "prefix-cache": "Prefix-cache aware",
  hybrid: "Hybrid"
};

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm text-muted">
        {label}
        <span className="font-mono text-xs text-ink">
          {format ? format(value) : value}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-[var(--accent)]"
      />
    </label>
  );
}

/** All simulation parameters. Changing any value rebuilds the run (via the hook). */
export function SimControls({
  config,
  onChange,
  disabled
}: {
  config: SimConfig;
  onChange: (next: SimConfig) => void;
  disabled?: boolean;
}) {
  const set = <K extends keyof SimConfig>(key: K, value: SimConfig[K]) =>
    onChange({ ...config, [key]: value });

  return (
    <div className={cn("space-y-5", disabled && "pointer-events-none opacity-60")}>
      <div>
        <p className="mb-2 text-sm font-medium text-ink">Routing strategy</p>
        <div className="grid grid-cols-2 gap-1.5">
          {STRATEGIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set("strategy", s)}
              aria-pressed={config.strategy === s}
              className={cn(
                "rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs transition-colors",
                config.strategy === s
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border text-muted hover:text-ink"
              )}
            >
              {strategyLabels[s]}
            </button>
          ))}
        </div>
      </div>

      {config.strategy === "hybrid" && (
        <Slider
          label="Cache affinity vs. load"
          value={config.cacheAffinity}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => set("cacheAffinity", v)}
          format={(v) => `${Math.round(v * 100)}% cache`}
        />
      )}

      <div className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Slider label="Workers" value={config.workers} min={1} max={12} onChange={(v) => set("workers", v)} />
        <Slider label="Requests" value={config.requestCount} min={10} max={500} step={10} onChange={(v) => set("requestCount", v)} />
        <Slider label="Arrival interval" value={config.arrivalInterval} min={1} max={10} onChange={(v) => set("arrivalInterval", v)} />
        <Slider label="Prefix families" value={config.prefixFamilies} min={1} max={32} onChange={(v) => set("prefixFamilies", v)} />
        <Slider label="Prefix similarity" value={config.prefixSimilarity} min={0} max={1} step={0.05} onChange={(v) => set("prefixSimilarity", v)} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Cache capacity" value={config.cacheCapacity} min={0} max={16} onChange={(v) => set("cacheCapacity", v)} />
        <Slider label="Prefix length" value={config.prefixLength} min={0} max={2048} step={64} onChange={(v) => set("prefixLength", v)} format={(v) => `${v} tok`} />
        <Slider label="Suffix length" value={config.suffixLength} min={0} max={1024} step={32} onChange={(v) => set("suffixLength", v)} format={(v) => `${v} tok`} />
        <Slider label="Prefill cost/token" value={config.prefillCostPerToken} min={0.1} max={4} step={0.1} onChange={(v) => set("prefillCostPerToken", v)} />
        <Slider label="Decode cost/token" value={config.decodeCostPerToken} min={0.05} max={2} step={0.05} onChange={(v) => set("decodeCostPerToken", v)} />
        <Slider label="Seed" value={config.seed} min={1} max={9999} onChange={(v) => set("seed", v)} />
      </div>

      <label className="block">
        <span className="text-sm text-muted">Eviction policy</span>
        <select
          value={config.evictionPolicy}
          onChange={(e) => set("evictionPolicy", e.target.value as EvictionPolicy)}
          className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="lru">LRU (least recently used)</option>
          <option value="lfu">LFU (least frequently used)</option>
        </select>
      </label>
    </div>
  );
}
