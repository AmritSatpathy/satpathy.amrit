import type { EvictionPolicy } from "./types";

/**
 * A per-worker prefix cache keyed by prefix-family id. Supports LRU and LFU
 * eviction. Deterministic: ties break by lowest key so results are
 * reproducible. Pure data structure, independent of the simulation loop.
 */
export class PrefixCache {
  private capacity: number;
  private policy: EvictionPolicy;
  /** family -> recency counter (LRU) */
  private recency = new Map<number, number>();
  /** family -> frequency counter (LFU) */
  private freq = new Map<number, number>();
  private clock = 0;
  evictions = 0;

  constructor(capacity: number, policy: EvictionPolicy) {
    this.capacity = Math.max(0, capacity);
    this.policy = policy;
  }

  has(family: number): boolean {
    return this.recency.has(family);
  }

  /** Record an access. Returns true if it was already cached (a hit). */
  access(family: number): boolean {
    const hit = this.recency.has(family);
    this.clock += 1;
    this.recency.set(family, this.clock);
    this.freq.set(family, (this.freq.get(family) ?? 0) + 1);
    if (!hit) this.evictIfNeeded(family);
    return hit;
  }

  private evictIfNeeded(justAdded: number) {
    if (this.capacity === 0) {
      // Nothing can stay cached.
      this.recency.delete(justAdded);
      this.freq.delete(justAdded);
      return;
    }
    while (this.recency.size > this.capacity) {
      const victim = this.pickVictim(justAdded);
      if (victim === null) break;
      this.recency.delete(victim);
      this.freq.delete(victim);
      this.evictions += 1;
    }
  }

  private pickVictim(justAdded: number): number | null {
    let victim: number | null = null;
    let best = Infinity;
    for (const [family, rec] of this.recency) {
      if (family === justAdded) continue; // don't evict the entry we just added
      const metric = this.policy === "lru" ? rec : (this.freq.get(family) ?? 0);
      // Lowest recency (LRU) or lowest frequency (LFU) is the victim;
      // ties break by lowest family id for determinism.
      if (metric < best || (metric === best && (victim === null || family < victim))) {
        best = metric;
        victim = family;
      }
    }
    return victim;
  }

  /** Snapshot of currently cached families, sorted for stable rendering. */
  contents(): number[] {
    return Array.from(this.recency.keys()).sort((a, b) => a - b);
  }
}
