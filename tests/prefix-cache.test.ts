import { describe, it, expect } from "vitest";
import { PrefixCache } from "@/lib/sim/prefix-cache";

describe("PrefixCache", () => {
  it("reports miss then hit for the same family", () => {
    const c = new PrefixCache(2, "lru");
    expect(c.access(1)).toBe(false); // first time: miss
    expect(c.access(1)).toBe(true); // cached now: hit
  });

  it("evicts the least-recently-used entry (LRU)", () => {
    const c = new PrefixCache(2, "lru");
    c.access(1);
    c.access(2);
    c.access(1); // 1 is now more recent than 2
    c.access(3); // capacity 2 -> evict LRU (2)
    expect(c.has(1)).toBe(true);
    expect(c.has(2)).toBe(false);
    expect(c.has(3)).toBe(true);
    expect(c.evictions).toBe(1);
  });

  it("evicts the least-frequently-used entry (LFU)", () => {
    const c = new PrefixCache(2, "lfu");
    c.access(1);
    c.access(1); // freq(1) = 2
    c.access(2); // freq(2) = 1
    c.access(3); // evict lowest freq (2)
    expect(c.has(1)).toBe(true);
    expect(c.has(2)).toBe(false);
    expect(c.has(3)).toBe(true);
  });

  it("with capacity 0 caches nothing (always a miss)", () => {
    const c = new PrefixCache(0, "lru");
    expect(c.access(1)).toBe(false);
    expect(c.has(1)).toBe(false);
    expect(c.access(1)).toBe(false);
  });

  it("contents are sorted and bounded by capacity", () => {
    const c = new PrefixCache(3, "lru");
    [5, 1, 3, 2, 4].forEach((f) => c.access(f));
    const contents = c.contents();
    expect(contents.length).toBe(3);
    expect(contents).toEqual([...contents].sort((a, b) => a - b));
  });
});
