import { Rng } from "./rng";
import { PrefixCache } from "./prefix-cache";
import type {
  SimConfig,
  SimResult,
  SimMetrics,
  WorkerSnapshot,
  RoutingEvent,
  RoutingStrategy
} from "./types";

interface Request {
  id: number;
  arrival: number;
  prefixFamily: number;
  prefillTokens: number;
  decodeTokens: number;
  cost: number; // service cost in ticks, set at admission
}

interface WorkerState {
  id: number;
  cache: PrefixCache;
  remaining: number; // ticks left on the in-flight request
  current: Request | null; // in-flight request (for latency)
  queue: Request[];
  busyTicks: number;
  cacheHits: number;
  cacheMisses: number;
  completed: number;
}

/**
 * Deterministic discrete-time simulation of KV-aware request routing.
 *
 * Pure logic: a given config always produces identical results (seeded Rng,
 * deterministic tie-breaks). `step()` advances one tick and is the single
 * source of processing logic; the UI drives it for animation and
 * `runToCompletion()` (used by tests) loops it. No wall-clock or unseeded
 * randomness anywhere.
 */
export class Simulation {
  readonly config: SimConfig;
  private rng!: Rng;
  private workers!: WorkerState[];
  private requests!: Request[];
  private rrCounter = 0;
  private tick = 0;
  private nextArrivalIdx = 0;
  private latencies: number[] = [];
  private events: RoutingEvent[] = [];

  constructor(config: SimConfig) {
    this.config = config;
    this.reset();
  }

  /** Reset to tick 0 with a fresh seeded RNG and regenerated workload. */
  reset(): void {
    this.rng = new Rng(this.config.seed);
    this.workers = Array.from({ length: Math.max(1, this.config.workers) }, (_, id) => ({
      id,
      cache: new PrefixCache(this.config.cacheCapacity, this.config.evictionPolicy),
      remaining: 0,
      current: null,
      queue: [],
      busyTicks: 0,
      cacheHits: 0,
      cacheMisses: 0,
      completed: 0
    }));
    this.rrCounter = 0;
    this.tick = 0;
    this.nextArrivalIdx = 0;
    this.latencies = [];
    this.events = [];
    this.requests = this.generateWorkload();
  }

  private generateWorkload(): Request[] {
    const reqs: Request[] = [];
    const families = Math.max(1, this.config.prefixFamilies);
    let t = 0;
    for (let i = 0; i < this.config.requestCount; i++) {
      const jitter = this.rng.int(0, Math.max(0, this.config.arrivalInterval));
      t += Math.max(
        1,
        this.config.arrivalInterval + jitter - Math.floor(this.config.arrivalInterval / 2)
      );

      let family: number;
      if (this.rng.bool(this.config.prefixSimilarity)) {
        const r = this.rng.next();
        family = Math.floor(r * r * families); // bias toward popular (low) ids
      } else {
        family = this.rng.index(families);
      }
      family = Math.min(family, families - 1);

      reqs.push({
        id: i,
        arrival: t,
        prefixFamily: family,
        prefillTokens: this.config.prefixLength,
        decodeTokens: this.config.suffixLength,
        cost: 0
      });
    }
    return reqs;
  }

  private serviceCost(req: Request, cacheHit: boolean): number {
    const prefill = cacheHit ? 0 : req.prefillTokens * this.config.prefillCostPerToken;
    const decode = req.decodeTokens * this.config.decodeCostPerToken;
    return Math.max(1, Math.round((prefill + decode) / 64));
  }

  private load(w: WorkerState): number {
    return w.queue.length + (w.remaining > 0 ? 1 : 0);
  }

  private leastLoaded(): number {
    let best = 0;
    for (let i = 1; i < this.workers.length; i++) {
      if (this.load(this.workers[i]) < this.load(this.workers[best])) best = i;
    }
    return best;
  }

  private pickWorker(req: Request): number {
    const n = this.workers.length;
    switch (this.config.strategy) {
      case "round-robin": {
        const id = this.rrCounter % n;
        this.rrCounter += 1;
        return id;
      }
      case "random":
        return this.rng.index(n);
      case "least-loaded":
        return this.leastLoaded();
      case "prefix-cache": {
        const holders = this.workers.filter((w) => w.cache.has(req.prefixFamily));
        if (holders.length > 0) {
          return holders.reduce((a, b) => (this.load(a) <= this.load(b) ? a : b)).id;
        }
        return this.leastLoaded();
      }
      case "hybrid":
      default: {
        const maxLoad = Math.max(1, ...this.workers.map((w) => this.load(w)));
        let bestId = 0;
        let bestScore = -Infinity;
        for (const w of this.workers) {
          const hit = w.cache.has(req.prefixFamily) ? 1 : 0;
          const normLoad = this.load(w) / maxLoad;
          const s =
            this.config.cacheAffinity * hit - (1 - this.config.cacheAffinity) * normLoad;
          if (s > bestScore || (s === bestScore && w.id < bestId)) {
            bestScore = s;
            bestId = w.id;
          }
        }
        return bestId;
      }
    }
  }

  private admit(req: Request): void {
    const workerId = this.pickWorker(req);
    const worker = this.workers[workerId];
    const hit = worker.cache.access(req.prefixFamily);
    if (hit) worker.cacheHits += 1;
    else worker.cacheMisses += 1;
    req.cost = this.serviceCost(req, hit);
    worker.queue.push(req);
    this.events.push({
      tick: this.tick,
      requestId: req.id,
      prefixFamily: req.prefixFamily,
      workerId,
      cacheHit: hit
    });
  }

  get isDone(): boolean {
    const pending = this.nextArrivalIdx < this.requests.length;
    const inFlight = this.workers.some((w) => w.remaining > 0 || w.queue.length > 0);
    return !pending && !inFlight;
  }

  get currentTick(): number {
    return this.tick;
  }

  /** Advance one tick. Returns false once the simulation is complete. */
  step(): boolean {
    if (this.isDone) return false;
    this.tick += 1;

    while (
      this.nextArrivalIdx < this.requests.length &&
      this.requests[this.nextArrivalIdx].arrival <= this.tick
    ) {
      this.admit(this.requests[this.nextArrivalIdx]);
      this.nextArrivalIdx += 1;
    }

    for (const w of this.workers) {
      if (w.remaining <= 0 && w.queue.length > 0) {
        w.current = w.queue.shift()!;
        w.remaining = w.current.cost;
      }
      if (w.remaining > 0 && w.current) {
        w.remaining -= 1;
        w.busyTicks += 1;
        if (w.remaining === 0) {
          w.completed += 1;
          this.latencies.push(this.tick - w.current.arrival);
          w.current = null;
        }
      }
    }
    return !this.isDone;
  }

  runToCompletion(maxTicks = 5_000_000): SimResult {
    while (!this.isDone && this.tick < maxTicks) this.step();
    return this.result();
  }

  snapshotWorkers(): WorkerSnapshot[] {
    return this.workers.map((w) => ({
      id: w.id,
      queueLength: w.queue.length,
      busyTicks: w.busyTicks,
      cache: w.cache.contents(),
      cacheHits: w.cacheHits,
      cacheMisses: w.cacheMisses,
      evictions: w.cache.evictions,
      completed: w.completed
    }));
  }

  metrics(): SimMetrics {
    const workers = this.snapshotWorkers();
    const hits = workers.reduce((s, w) => s + w.cacheHits, 0);
    const misses = workers.reduce((s, w) => s + w.cacheMisses, 0);
    const totalRouted = hits + misses;
    const completed = workers.reduce((s, w) => s + w.completed, 0);
    const busy = workers.map((w) => w.busyTicks);
    const totalBusy = busy.reduce((s, b) => s + b, 0);
    const meanBusy = totalBusy / workers.length || 0;
    const maxBusy = Math.max(0, ...busy);
    const queueLenSum = workers.reduce((s, w) => s + w.queueLength, 0);

    const sorted = [...this.latencies].sort((a, b) => a - b);
    const avgLatency = sorted.length ? sorted.reduce((s, l) => s + l, 0) / sorted.length : 0;
    const p95 = sorted.length
      ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]
      : 0;
    const ticks = Math.max(1, this.tick);

    return {
      cacheHitRate: totalRouted > 0 ? hits / totalRouted : 0,
      avgQueueLength: queueLenSum / workers.length,
      throughput: completed / ticks,
      avgLatency,
      p95Latency: p95,
      prefillSaved: totalRouted > 0 ? hits / totalRouted : 0,
      avgUtilization: totalBusy / (workers.length * ticks),
      loadImbalance: meanBusy > 0 ? maxBusy / meanBusy : 1,
      completed,
      totalTicks: this.tick
    };
  }

  result(): SimResult {
    return {
      config: this.config,
      metrics: this.metrics(),
      workers: this.snapshotWorkers(),
      events: this.events
    };
  }
}

export function runSim(config: SimConfig): SimResult {
  return new Simulation(config).runToCompletion();
}

export const STRATEGIES: RoutingStrategy[] = [
  "round-robin",
  "random",
  "least-loaded",
  "prefix-cache",
  "hybrid"
];
