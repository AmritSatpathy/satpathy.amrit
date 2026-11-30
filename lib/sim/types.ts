/** Public types for the KV-aware routing simulation. */

export type RoutingStrategy =
  | "round-robin"
  | "random"
  | "least-loaded"
  | "prefix-cache"
  | "hybrid";

export type EvictionPolicy = "lru" | "lfu";

export interface SimConfig {
  seed: number;
  workers: number;
  /** Total requests to generate. */
  requestCount: number;
  /** Mean arrival interval (ticks) between requests. */
  arrivalInterval: number;
  /** Number of distinct prefix families. Fewer => more sharing. */
  prefixFamilies: number;
  /** Probability a request reuses a popular prefix family (0..1). */
  prefixSimilarity: number;
  /** Tokens in a shared prefix. */
  prefixLength: number;
  /** Tokens in the request-specific suffix. */
  suffixLength: number;
  /** Per-worker cache capacity, in prefix entries. */
  cacheCapacity: number;
  evictionPolicy: EvictionPolicy;
  /** Compute cost per prefill token (relative units). */
  prefillCostPerToken: number;
  /** Compute cost per decode token (relative units). */
  decodeCostPerToken: number;
  strategy: RoutingStrategy;
  /** Hybrid weight: 1 = pure cache affinity, 0 = pure load balancing. */
  cacheAffinity: number;
}

export interface WorkerSnapshot {
  id: number;
  queueLength: number;
  busyTicks: number;
  cache: number[]; // prefix family ids currently cached
  cacheHits: number;
  cacheMisses: number;
  evictions: number;
  completed: number;
}

export interface SimMetrics {
  cacheHitRate: number;
  avgQueueLength: number;
  throughput: number; // completed requests per tick
  avgLatency: number;
  p95Latency: number;
  prefillSaved: number; // fraction of prefill cost saved by cache hits (0..1)
  avgUtilization: number; // 0..1
  loadImbalance: number; // max/mean busy ticks (>=1; 1 = perfectly balanced)
  completed: number;
  totalTicks: number;
}

export interface RoutingEvent {
  tick: number;
  requestId: number;
  prefixFamily: number;
  workerId: number;
  cacheHit: boolean;
}

export interface SimResult {
  config: SimConfig;
  metrics: SimMetrics;
  workers: WorkerSnapshot[];
  events: RoutingEvent[];
}

export const DEFAULT_CONFIG: SimConfig = {
  seed: 42,
  workers: 4,
  requestCount: 200,
  arrivalInterval: 2,
  prefixFamilies: 8,
  prefixSimilarity: 0.7,
  prefixLength: 512,
  suffixLength: 128,
  cacheCapacity: 3,
  evictionPolicy: "lru",
  prefillCostPerToken: 1,
  decodeCostPerToken: 0.2,
  strategy: "hybrid",
  cacheAffinity: 0.6
};
