import { describe, it, expect } from "vitest";
import { Simulation, runSim, STRATEGIES } from "@/lib/sim/engine";
import { DEFAULT_CONFIG, type SimConfig } from "@/lib/sim/types";

const base = (over: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  requestCount: 120,
  ...over
});

describe("Simulation", () => {
  it("is deterministic: same config -> identical metrics", () => {
    const m1 = runSim(base()).metrics;
    const m2 = runSim(base()).metrics;
    expect(m1).toEqual(m2);
  });

  it("completes every request", () => {
    const cfg = base({ requestCount: 100 });
    const res = runSim(cfg);
    expect(res.metrics.completed).toBe(cfg.requestCount);
  });

  it("records one routing event per request", () => {
    const cfg = base({ requestCount: 80 });
    const res = runSim(cfg);
    expect(res.events.length).toBe(cfg.requestCount);
  });

  it("produces metrics within valid ranges", () => {
    const res = runSim(base());
    const m = res.metrics;
    expect(m.cacheHitRate).toBeGreaterThanOrEqual(0);
    expect(m.cacheHitRate).toBeLessThanOrEqual(1);
    expect(m.avgUtilization).toBeGreaterThanOrEqual(0);
    expect(m.avgUtilization).toBeLessThanOrEqual(1);
    expect(m.loadImbalance).toBeGreaterThanOrEqual(1);
    expect(m.p95Latency).toBeGreaterThanOrEqual(0);
    expect(m.avgLatency).toBeGreaterThanOrEqual(0);
  });

  it("prefix-cache routing beats random on cache hit rate when sharing is high", () => {
    const cfg = base({
      prefixSimilarity: 0.95,
      prefixFamilies: 4,
      cacheCapacity: 4,
      requestCount: 200
    });
    const cacheAware = runSim({ ...cfg, strategy: "prefix-cache" }).metrics.cacheHitRate;
    const random = runSim({ ...cfg, strategy: "random" }).metrics.cacheHitRate;
    expect(cacheAware).toBeGreaterThan(random);
  });

  it("zero cache capacity yields a near-zero hit rate", () => {
    const res = runSim(base({ cacheCapacity: 0, strategy: "prefix-cache" }));
    expect(res.metrics.cacheHitRate).toBe(0);
  });

  it("runs all strategies without error and completes work", () => {
    for (const strategy of STRATEGIES) {
      const res = runSim(base({ strategy, requestCount: 60 }));
      expect(res.metrics.completed).toBe(60);
    }
  });

  it("step() reaches the same end state as runToCompletion()", () => {
    const cfg = base({ requestCount: 90 });
    const stepped = new Simulation(cfg);
    while (stepped.step()) {
      /* advance */
    }
    const direct = new Simulation(cfg).runToCompletion().metrics;
    expect(stepped.metrics()).toEqual(direct);
  });

  it("handles a single worker", () => {
    const res = runSim(base({ workers: 1, requestCount: 50 }));
    expect(res.metrics.completed).toBe(50);
    expect(res.metrics.loadImbalance).toBeCloseTo(1, 5);
  });

  it("handles a single request", () => {
    const res = runSim(base({ requestCount: 1 }));
    expect(res.metrics.completed).toBe(1);
    expect(res.events.length).toBe(1);
  });

  it("reset() restores a fresh run", () => {
    const sim = new Simulation(base({ requestCount: 40 }));
    sim.runToCompletion();
    const first = sim.metrics();
    sim.reset();
    sim.runToCompletion();
    expect(sim.metrics()).toEqual(first);
  });
});
