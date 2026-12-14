// Port of kv_router.cache: block-level prefix keys, the ground-truth KV
// allocator, and the router-side metadata index.
//
// Faithfulness note: the Python allocator keys blocks with a SHA-256 chain over
// namespace identity and exact token IDs (cache/prefix.py). The showcase instead
// derives a collision-free string key from the same inputs (namespace fields +
// the running tuple of tokens for each full block). Prefix *matching* behaviour
// is identical because keys are a deterministic, injective function of the same
// data; only the opaque key bytes differ. Validated against Python fixtures.

export function blocksFor(tokenCount, blockSizeTokens) {
  return Math.floor((tokenCount + blockSizeTokens - 1) / blockSizeTokens);
}

function namespaceRoot(ns) {
  const n = ns || {};
  return [
    "m:" + (n.model ?? "default"),
    "t:" + (n.tokenizer ?? "default"),
    "a:" + (n.adapter ?? ""),
    "x:" + (n.tenant ?? ""),
  ].join("|");
}

// Returns an array of block keys for each full block of the prompt, chaining the
// parent key so a key encodes the entire prefix up to and including that block.
export function prefixKeys(tokens, blockSizeTokens, namespace) {
  let parent = namespaceRoot(namespace);
  const keys = [];
  for (
    let start = 0;
    start <= tokens.length - blockSizeTokens;
    start += blockSizeTokens
  ) {
    const block = tokens.slice(start, start + blockSizeTokens).join(",");
    parent = parent + ">" + block;
    keys.push(parent);
  }
  return keys;
}

export function matchingBlocks(prefix, resident) {
  for (let i = 0; i < prefix.length; i++) {
    if (!resident.has(prefix[i])) return i;
  }
  return prefix.length;
}

export class CacheOccupancy {
  constructor(capacityBlocks, cachedBlocks = 0, reservedBlocks = 0, pinnedBlocks = 0) {
    this.capacityBlocks = capacityBlocks;
    this.cachedBlocks = cachedBlocks;
    this.reservedBlocks = reservedBlocks;
    this.pinnedBlocks = pinnedBlocks;
  }
  get usedBlocks() {
    return this.cachedBlocks + this.reservedBlocks;
  }
  equals(other) {
    return (
      this.capacityBlocks === other.capacityBlocks &&
      this.cachedBlocks === other.cachedBlocks &&
      this.reservedBlocks === other.reservedBlocks &&
      this.pinnedBlocks === other.pinnedBlocks
    );
  }
}

export class CacheObservation {
  constructor(matchedTokens, occupancy, revision, sourceUs, observedAtUs) {
    this.matchedTokens = matchedTokens;
    this.occupancy = occupancy;
    this.revision = revision;
    this.sourceUs = sourceUs; // null when nothing delivered
    this.observedAtUs = observedAtUs;
  }
  get ageUs() {
    if (this.sourceUs === null) return null;
    return this.observedAtUs - this.sourceUs;
  }
}

// Ground-truth allocator for one worker. Mirrors cache/allocator.py: LRU of
// unpinned blocks, reference counts, atomic reservation, commit on first token,
// release on completion, and a change log for metadata deltas.
export class KVCache {
  constructor(config) {
    this.config = config;
    this._references = new Map(); // key -> refcount
    this._evictable = new Map(); // key -> null, insertion-ordered LRU
    this._reservedBlocks = 0;
    this._changedKeys = new Map();
    this.evictions = 0;
    this.peakUsedBlocks = 0;
    this._lastPublished = this.occupancy();
  }

  occupancy() {
    return new CacheOccupancy(
      this.config.capacityBlocks,
      this._references.size,
      this._reservedBlocks,
      this._references.size - this._evictable.size
    );
  }

  reset() {
    this._references.clear();
    this._evictable.clear();
    this._reservedBlocks = 0;
    this._changedKeys.clear();
    this._lastPublished = this.occupancy();
  }

  _pin(key) {
    this._evictable.delete(key);
    this._references.set(key, this._references.get(key) + 1);
  }

  reserve(prefix, requiredBlocks) {
    if (requiredBlocks < Math.max(1, prefix.length)) {
      throw new Error("required_blocks must cover the full prefix");
    }
    if (requiredBlocks > this.config.capacityBlocks) return null;

    const reusedBlocks = matchingBlocks(prefix, {
      has: (k) => this._references.has(k),
    });
    const reusedKeys = prefix.slice(0, reusedBlocks);
    const privateBlocks = requiredBlocks - reusedBlocks;
    const usedBlocks = this._references.size + this._reservedBlocks;
    const neededEvictions = Math.max(
      0,
      usedBlocks + privateBlocks - this.config.capacityBlocks
    );
    let evictableAfterPinning = this._evictable.size;
    for (const key of reusedKeys) {
      if (this._evictable.has(key)) evictableAfterPinning -= 1;
    }
    if (neededEvictions > evictableAfterPinning) return null;

    for (const key of reusedKeys) this._pin(key);
    for (let i = 0; i < neededEvictions; i++) {
      const key = this._evictable.keys().next().value;
      this._evictable.delete(key);
      this._references.delete(key);
      this._changedKeys.set(key, null);
    }
    this.evictions += neededEvictions;
    this._reservedBlocks += privateBlocks;
    this.peakUsedBlocks = Math.max(
      this.peakUsedBlocks,
      this._references.size + this._reservedBlocks
    );
    return {
      owner: this,
      prefix,
      reusedBlocks,
      privateBlocks,
      committed: false,
      released: false,
    };
  }

  commit(reservation) {
    this._requireActive(reservation);
    if (reservation.committed) throw new Error("already committed");
    const computed = reservation.prefix.slice(reservation.reusedBlocks);
    for (const key of computed) {
      if (this._references.has(key)) this._pin(key);
      else {
        this._references.set(key, 1);
        this._changedKeys.set(key, null);
      }
    }
    reservation.privateBlocks -= computed.length;
    this._reservedBlocks -= computed.length;
    reservation.committed = true;
  }

  release(reservation) {
    this._requireActive(reservation);
    const pinned = reservation.committed
      ? reservation.prefix
      : reservation.prefix.slice(0, reservation.reusedBlocks);
    for (let i = pinned.length - 1; i >= 0; i--) {
      const key = pinned[i];
      const next = this._references.get(key) - 1;
      this._references.set(key, next);
      if (next === 0) this._evictable.set(key, null);
    }
    this._reservedBlocks -= reservation.privateBlocks;
    reservation.released = true;
  }

  takeDelta() {
    const occupancy = this.occupancy();
    if (occupancy.equals(this._lastPublished) && this._changedKeys.size === 0) {
      return null;
    }
    const inserted = [];
    const evicted = [];
    for (const key of this._changedKeys.keys()) {
      if (this._references.has(key)) inserted.push(key);
      else evicted.push(key);
    }
    this._lastPublished = occupancy;
    this._changedKeys.clear();
    return { occupancy, inserted, evicted };
  }

  _requireActive(reservation) {
    if (reservation.owner !== this || reservation.released) {
      throw new Error("reservation is not active in this cache");
    }
  }
}

export class RouterCacheIndex {
  constructor(configs) {
    this._views = new Map();
    for (const [workerId, config] of configs) {
      this._views.set(workerId, {
        occupancy: new CacheOccupancy(config.capacityBlocks),
        blockSizeTokens: config.blockSizeTokens,
        residentKeys: new Set(),
        revision: 0,
        sourceUs: null,
        epoch: 0,
      });
    }
  }

  reset(workerId, epoch) {
    const view = this._views.get(workerId);
    if (epoch <= view.epoch) throw new Error("cache epoch must advance");
    view.epoch = epoch;
    view.revision = 0;
    view.sourceUs = null;
    view.residentKeys.clear();
    view.occupancy = new CacheOccupancy(view.occupancy.capacityBlocks);
  }

  apply(update) {
    const view = this._views.get(update.workerId);
    if (update.epoch < view.epoch) return false;
    if (update.epoch > view.epoch) throw new Error("unannounced cache epoch");
    if (update.revision !== view.revision + 1) {
      throw new Error("out-of-order cache revision");
    }
    for (const key of update.delta.evicted) view.residentKeys.delete(key);
    for (const key of update.delta.inserted) view.residentKeys.add(key);
    view.occupancy = update.delta.occupancy;
    view.revision = update.revision;
    view.sourceUs = update.sourceUs;
    return true;
  }

  observe(workerId, prefix, nowUs) {
    const view = this._views.get(workerId);
    const matched = matchingBlocks(prefix, view.residentKeys) * view.blockSizeTokens;
    return new CacheObservation(
      matched,
      view.occupancy,
      view.revision,
      view.sourceUs,
      nowUs
    );
  }
}
