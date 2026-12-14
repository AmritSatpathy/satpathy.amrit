// Port of kv_router.routing: the per-request/worker observation types, the
// RoutingCost work proxy, the seven baselines, and the adaptive SLO-aware
// policy with its three ablations. The arithmetic mirrors routing/policies.py
// and routing/adaptive.py exactly.

export const DEFAULT_OUTPUT_TOKEN_HINT = 8;

export class RoutingCost {
  constructor(prefillUsPerToken = 1, decodeUsPerToken = 1, iterationOverheadUs = 0) {
    this.prefillUsPerToken = prefillUsPerToken;
    this.decodeUsPerToken = decodeUsPerToken;
    this.iterationOverheadUs = iterationOverheadUs;
  }
  workUs(prefillTokens, decodeSteps) {
    return (
      prefillTokens * this.prefillUsPerToken + decodeSteps * this.decodeUsPerToken
    );
  }
}

// WorkerObservation is a plain object with helper getters, built by the engine.
export function outstandingRequests(w) {
  return w.queuedRequests + w.activePrefills + w.activeDecodes;
}
export function estimatedWorkUs(w) {
  return w.cost.workUs(w.pendingPrefillTokens, w.estimatedDecodeSteps);
}
export function cachedPromptTokens(w) {
  return w.cache === null ? 0 : w.cache.matchedTokens;
}

// --- A Mersenne-Twister-free deterministic RNG matching Random.choice usage ---
// RandomRouting uses Python's random.Random(seed).choice. We port a mulberry32
// PRNG for the showcase (the Python fixtures use the real MT19937, so the
// `random` policy is NOT bit-compatible across runtimes; this is disclosed in
// the UI). All other policies are deterministic and exactly match Python.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class RandomRouting {
  constructor(seed = 0) {
    this._rng = makeRng(seed);
  }
  select(request, workers) {
    return workers[Math.floor(this._rng() * workers.length)].workerId;
  }
}

class RoundRobin {
  constructor() {
    this._index = 0;
  }
  select(request, workers) {
    const worker = workers[this._index % workers.length];
    this._index += 1;
    return worker.workerId;
  }
}

function minBy(items, key) {
  let best = items[0];
  let bestKey = key(best);
  for (let i = 1; i < items.length; i++) {
    const k = key(items[i]);
    if (cmpKey(k, bestKey) < 0) {
      best = items[i];
      bestKey = k;
    }
  }
  return best;
}

// Compare tuple keys element-wise. Numbers and strings only.
function cmpKey(a, b) {
  const aa = Array.isArray(a) ? a : [a];
  const bb = Array.isArray(b) ? b : [b];
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
    const x = aa[i];
    const y = bb[i];
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

const outstandingKey = (w) => [outstandingRequests(w), w.workerId];

class LeastOutstanding {
  select(request, workers) {
    return minBy(workers, outstandingKey).workerId;
  }
}

function projectedWorkUs(request, worker) {
  return (
    estimatedWorkUs(worker) +
    worker.cost.workUs(request.promptTokenCount, request.outputTokenHint - 1)
  );
}

class LeastEstimatedWorkload {
  select(request, workers) {
    return minBy(workers, (w) => [projectedWorkUs(request, w), w.workerId]).workerId;
  }
}

class MaxPrefixReuse {
  select(request, workers) {
    return minBy(workers, (w) => [-cachedPromptTokens(w), w.workerId]).workerId;
  }
}

// Python uses float.as_integer_ratio() to stay in exact integer arithmetic.
// For the showcase we keep float arithmetic; the cache_weight values in use
// (0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2) are exactly representable, so the
// ordering is identical.
class FixedWeightCacheLoad {
  constructor(cacheWeight = 1.0) {
    this.cacheWeight = cacheWeight;
  }
  select(request, workers) {
    const weight = this.cacheWeight;
    const score = (worker) => {
      const uncached = request.promptTokenCount - cachedPromptTokens(worker);
      const coldPrefillUs = worker.cost.workUs(request.promptTokenCount, 0);
      const decodeEquivalents = uncached === 0 ? 1 : 0;
      const cachedPrefillUs = worker.cost.workUs(uncached, decodeEquivalents);
      return [
        projectedWorkUs(request, worker) - weight * (coldPrefillUs - cachedPrefillUs),
        worker.workerId,
      ];
    };
    return minBy(workers, score).workerId;
  }
}

class LoadThresholdAffinity {
  constructor(minMatchedTokens = 1, maxOutstandingGap = 1) {
    this.minMatchedTokens = minMatchedTokens;
    this.maxOutstandingGap = maxOutstandingGap;
  }
  select(request, workers) {
    const leastLoaded = minBy(workers, outstandingKey);
    const affinity = minBy(workers, (w) => [
      -cachedPromptTokens(w),
      outstandingRequests(w),
      w.workerId,
    ]);
    if (
      cachedPromptTokens(affinity) >= this.minMatchedTokens &&
      outstandingRequests(affinity) <=
        outstandingRequests(leastLoaded) + this.maxOutstandingGap
    ) {
      return affinity.workerId;
    }
    return leastLoaded.workerId;
  }
}

function queueWaitUs(worker) {
  const ahead = outstandingRequests(worker);
  const fullWaveSlots =
    Math.floor(ahead / worker.maxSequences) * worker.maxSequences;
  const waveWorkUs = (estimatedWorkUs(worker) * fullWaveSlots) / Math.max(1, ahead);
  const elapsedUs = worker.iterationElapsedUs;
  if (elapsedUs === null || elapsedUs === undefined) return waveWorkUs;
  const busyIterationUs =
    worker.cost.iterationOverheadUs +
    worker.cost.workUs(worker.activePrefillTokens, worker.activeDecodes);
  return Math.max(waveWorkUs, busyIterationUs - elapsedUs);
}

function lateUs(predictedUs, budgetUs) {
  return budgetUs === null || budgetUs === undefined
    ? 0
    : Math.max(0, predictedUs - budgetUs);
}

export class AdaptiveSLOAware {
  constructor({
    freshnessHalfLifeUs = 50,
    queueWeight = 0.25,
    pressureWeight = 0.5,
    sloWeight = 2.0,
  } = {}) {
    this.freshnessHalfLifeUs = freshnessHalfLifeUs;
    this.queueWeight = queueWeight;
    this.pressureWeight = pressureWeight;
    this.sloWeight = sloWeight;
  }

  estimate(request, worker) {
    let cacheConfidence = 0.0;
    let cachePressure = 0.0;
    const cache = worker.cache;
    if (cache !== null && cache !== undefined) {
      const ageUs = cache.ageUs;
      if (ageUs !== null && ageUs !== undefined) {
        const halfLife = this.freshnessHalfLifeUs;
        cacheConfidence =
          halfLife === null ? 1.0 : Math.pow(2.0, -Math.max(0, ageUs) / halfLife);
        const occ = cache.occupancy;
        cachePressure = occ.usedBlocks / occ.capacityBlocks;
      }
    }

    const cost = worker.cost;
    const matched = cachedPromptTokens(worker);
    const uncached = request.promptTokenCount - cacheConfidence * matched;
    let prefillWorkUs = uncached * cost.prefillUsPerToken;
    if (matched === request.promptTokenCount) {
      prefillWorkUs += cacheConfidence * cost.decodeUsPerToken;
    }

    const qWait = queueWaitUs(worker);
    const coDecodes = Math.min(worker.activeDecodes, worker.maxSequences - 1);
    const sharedDecodeUs = coDecodes * cost.decodeUsPerToken;
    const firstTokenWorkUs = prefillWorkUs + cost.iterationOverheadUs;
    const soloDecodeUs = cost.decodeUsPerToken + cost.iterationOverheadUs;
    const decodeSteps = request.outputTokenHint - 1;
    const decodeIterationUs = soloDecodeUs + sharedDecodeUs;
    const ttftUs = qWait + firstTokenWorkUs + sharedDecodeUs;
    const endToEndUs = ttftUs + decodeSteps * decodeIterationUs;

    let sloTardinessUs = 0.0;
    if (request.slo) {
      const slo = request.slo;
      sloTardinessUs =
        lateUs(ttftUs, slo.ttftUs) +
        decodeSteps * lateUs(decodeIterationUs, slo.tpotUs) +
        lateUs(endToEndUs, slo.endToEndUs);
    }

    const scoreUs =
      firstTokenWorkUs +
      decodeSteps * soloDecodeUs +
      this.queueWeight * qWait +
      this.pressureWeight * cachePressure * cachePressure * prefillWorkUs +
      this.sloWeight * sloTardinessUs;

    return {
      cacheConfidence,
      uncachedPromptTokens: uncached,
      prefillWorkUs,
      queueWaitUs: qWait,
      ttftUs,
      tpotUs: decodeSteps ? decodeIterationUs : null,
      endToEndUs,
      cachePressure,
      sloTardinessUs,
      scoreUs,
    };
  }

  select(request, workers) {
    return minBy(workers, (w) => [this.estimate(request, w).scoreUs, w.workerId])
      .workerId;
  }
}

export const POLICY_NAMES = [
  "random",
  "round-robin",
  "least-outstanding",
  "least-workload",
  "max-prefix",
  "fixed-weight",
  "load-threshold-affinity",
  "adaptive",
  "adaptive-no-freshness",
  "adaptive-no-pressure",
  "adaptive-no-slo",
];

export function makePolicy(name, { seed = 0, cacheWeight = 1.0, adaptive = null } = {}) {
  const base = adaptive || new AdaptiveSLOAware();
  switch (name) {
    case "random":
      return new RandomRouting(seed);
    case "round-robin":
      return new RoundRobin();
    case "least-outstanding":
      return new LeastOutstanding();
    case "least-workload":
      return new LeastEstimatedWorkload();
    case "max-prefix":
      return new MaxPrefixReuse();
    case "fixed-weight":
      return new FixedWeightCacheLoad(cacheWeight);
    case "load-threshold-affinity":
      return new LoadThresholdAffinity();
    case "adaptive":
      return base;
    case "adaptive-no-freshness":
      return new AdaptiveSLOAware({ ...base, freshnessHalfLifeUs: null });
    case "adaptive-no-pressure":
      return new AdaptiveSLOAware({ ...base, pressureWeight: 0 });
    case "adaptive-no-slo":
      return new AdaptiveSLOAware({ ...base, sloWeight: 0 });
    default:
      throw new Error("unknown policy " + name);
  }
}
