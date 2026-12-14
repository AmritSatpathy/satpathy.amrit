// Port of kv_router.simulator.engine: a virtual-time, iteration-boundary
// scheduler with FCFS worker queues, optional KV cache admission, delayed
// versioned cache metadata, and online routing. Equal-time arrivals enter in
// input order; completions and due cache updates take effect before arrivals
// are observed at a timestamp. The engine consumes no randomness.
//
// This mirrors engine.py event-for-event. It emits an optional per-event trace
// (events array) so the playground can animate routing, cache hits, evictions
// and completions. Metrics use the same measurement window contract as
// benchmarks/metrics.py.

import {
  KVCache,
  RouterCacheIndex,
  blocksFor,
  prefixKeys,
} from "./cache.js";
import { RoutingCost } from "./routing.js";

// ---- a small binary min-heap keyed by [timeUs, order] ----
class MinHeap {
  constructor() {
    this._a = [];
  }
  get size() {
    return this._a.length;
  }
  peekTime() {
    return this._a[0][0];
  }
  push(item) {
    const a = this._a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this._less(a[i], a[p])) {
        [a[i], a[p]] = [a[p], a[i]];
        i = p;
      } else break;
    }
  }
  pop() {
    const a = this._a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      for (;;) {
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        let s = i;
        if (l < n && this._less(a[l], a[s])) s = l;
        if (r < n && this._less(a[r], a[s])) s = r;
        if (s === i) break;
        [a[i], a[s]] = [a[s], a[i]];
        i = s;
      }
    }
    return top;
  }
  _less(x, y) {
    if (x[0] !== y[0]) return x[0] < y[0];
    return x[1] < y[1];
  }
}

// Build the WorkerObservation the router sees, from live worker state.
function observe(worker, cacheObs, nowUs) {
  if (worker.preCrashLoad !== null) {
    const { load, observedAtUs } = worker.preCrashLoad;
    const elapsed = load.iterationElapsedUs;
    return {
      ...load,
      cache: cacheObs,
      iterationElapsedUs:
        elapsed === null ? null : elapsed + nowUs - observedAtUs,
    };
  }
  const iteration = worker.inFlight;
  const active = iteration === null ? worker.decoding : iteration.sequences;
  let activePrefills = 0;
  let activePrefillTokens = 0;
  let estimatedDecodeSteps = worker.queuedDecodeSteps;
  for (const seq of active) {
    const emitted = seq.emittedTokens;
    const hint = seq.request.outputTokenHint;
    if (emitted === 0) {
      activePrefills += 1;
      activePrefillTokens += seq.request.promptTokens.length;
      estimatedDecodeSteps += hint - 1;
    } else {
      estimatedDecodeSteps += Math.max(1, hint - emitted);
    }
  }
  return {
    workerId: worker.config.workerId,
    maxSequences: worker.config.maxSequences,
    queuedRequests: worker.queue.length,
    activePrefills,
    activeDecodes: active.length - activePrefills,
    pendingPrefillTokens: worker.queuedPromptTokens + activePrefillTokens,
    estimatedDecodeSteps,
    cost: worker.routingCost,
    cache: cacheObs,
    activePrefillTokens,
    iterationElapsedUs: iteration === null ? null : nowUs - iteration.startedAtUs,
  };
}

function iterationUs(latency, prefillTokens, decodingSequences) {
  return (
    latency.overheadUs +
    prefillTokens * latency.prefillUsPerToken +
    decodingSequences * latency.decodeUsPerToken
  );
}

function routingCostFor(config) {
  if (config.routingCost) return config.routingCost;
  const l = config.latency;
  return new RoutingCost(l.prefillUsPerToken, l.decodeUsPerToken, l.overheadUs);
}

// workers: [{workerId, maxSequences, latency:{prefillUsPerToken,decodeUsPerToken,overheadUs},
//            cache:{capacityBlocks,blockSizeTokens,metadataDelayUs}|null}]
// arrivals: [{requestId, arrivalUs, promptTokens:[int], outputTokenCount,
//             outputTokenHint, slo:{ttftUs,tpotUs,endToEndUs}|null, cacheNamespace}]
// For routed runs pass a policy with .select(request, workers). For assigned
// runs pass arrivals with .workerId and policy=null.
export function simulate(
  workers,
  arrivals,
  { policy = null, window = null, outages = [], collectEvents = false } = {}
) {
  const workerStates = new Map();
  for (const config of workers) {
    const cache = config.cache ? new KVCache(config.cache) : null;
    workerStates.set(config.workerId, {
      config,
      cache,
      routingCost: routingCostFor(config),
      queue: [],
      queuedPromptTokens: 0,
      queuedDecodeSteps: 0,
      decoding: [],
      inFlight: null,
      busyUs: 0,
      peakBatchSize: 0,
      cacheRevision: 0,
      epoch: 0,
      online: true,
      visible: true,
      preCrashLoad: null,
    });
  }

  const cacheConfigs = new Map();
  for (const [wid, w] of workerStates) {
    if (w.config.cache) cacheConfigs.set(wid, w.config.cache);
  }
  const routerIndex = new RouterCacheIndex(cacheConfigs);
  const sortedIds = [...workerStates.keys()].sort();
  const candidates = policy ? sortedIds.map((k) => workerStates.get(k)) : [];
  const activity = window ? new Map() : null;
  if (window) for (const k of workerStates.keys()) activity.set(k, { busyUs: 0, outputTokens: 0, evictedBlocks: 0 });

  let order = 0;
  const events = new MinHeap();
  const planned = [...outages].sort((a, b) =>
    a.crashUs !== b.crashUs ? a.crashUs - b.crashUs : a.workerId < b.workerId ? -1 : 1
  );
  for (const outage of planned) {
    const key = outage.workerId;
    events.push([outage.crashUs, order++, { _t: "crash", workerId: key }]);
    const discoveryUs = outage.crashUs + (outage.detectionDelayUs || 0);
    events.push([discoveryUs, order++, { _t: "discover", workerId: key }]);
    events.push([outage.recoveryUs, order++, { _t: "recover", workerId: key }]);
  }
  for (const arrival of arrivals) {
    const au = policy ? arrival.arrivalUs : arrival.request.arrivalUs;
    events.push([au, order++, { _t: "arrival", payload: arrival }]);
  }

  const trace = collectEvents ? [] : null;

  function publishCache(worker, sourceUs) {
    const cache = worker.cache;
    if (!cache) return;
    const delta = cache.takeDelta();
    if (delta) {
      worker.cacheRevision += 1;
      const update = {
        workerId: worker.config.workerId,
        revision: worker.cacheRevision,
        sourceUs,
        delta,
        epoch: worker.epoch,
      };
      const deliveryUs = sourceUs + cache.config.metadataDelayUs;
      events.push([deliveryUs, order++, { _t: "cacheUpdate", update }]);
    }
  }

  function accountIteration(worker, iteration, endUs, emitted) {
    const startUs = iteration.startedAtUs;
    worker.busyUs += endUs - startUs;
    if (window) {
      const measured = activity.get(iteration.workerId);
      measured.busyUs += Math.max(
        0,
        Math.min(window.endUs, endUs) - Math.max(window.startUs, startUs)
      );
      if (window.startUs <= endUs && endUs < window.endUs) {
        measured.outputTokens += emitted;
      }
    }
  }

  function enqueue(worker, request, probe) {
    const cache = worker.cache;
    if (!cache) {
      worker.queue.push({ request, prefix: [], requiredBlocks: 0, observation: null });
      worker.queuedPromptTokens += request.promptTokens.length;
      worker.queuedDecodeSteps += request.outputTokenHint - 1;
      return null;
    }
    const config = cache.config;
    const requiredBlocks = blocksFor(
      request.promptTokens.length + request.outputTokenCount,
      config.blockSizeTokens
    );
    if (requiredBlocks > config.capacityBlocks) {
      return {
        requestId: request.requestId,
        workerId: worker.config.workerId,
        rejectedAtUs: request.arrivalUs,
        requiredBlocks,
        capacityBlocks: config.capacityBlocks,
      };
    }
    let prefix, observation;
    if (!probe) {
      prefix = prefixKeys(request.promptTokens, config.blockSizeTokens, request.cacheNamespace);
      observation = routerIndex.observe(worker.config.workerId, prefix, request.arrivalUs);
    } else {
      [prefix, observation] = probe;
    }
    worker.queue.push({ request, prefix, requiredBlocks, observation });
    worker.queuedPromptTokens += request.promptTokens.length;
    worker.queuedDecodeSteps += request.outputTokenHint - 1;
    return null;
  }

  function startIteration(worker, nowUs) {
    if (!worker.online || worker.inFlight !== null || (!worker.queue.length && !worker.decoding.length)) {
      return null;
    }
    const batch = worker.decoding;
    worker.decoding = [];
    let decodingCount = batch.length;
    let prefillTokens = 0;
    const cache = worker.cache;
    while (worker.queue.length && batch.length < worker.config.maxSequences) {
      const queued = worker.queue[0];
      const request = queued.request;
      let uncachedTokens = request.promptTokens.length;
      let reservation = null;
      if (cache) {
        reservation = cache.reserve(queued.prefix, queued.requiredBlocks);
        if (reservation === null) break;
        const reusedTokens = reservation.reusedBlocks * cache.config.blockSizeTokens;
        uncachedTokens -= reusedTokens;
        cacheTimings.push({
          requestId: request.requestId,
          workerId: worker.config.workerId,
          observedOnArrival: queued.observation,
          reusedPromptTokens: reusedTokens,
        });
        if (trace && reusedTokens > 0) {
          trace.push({ t: nowUs, kind: "cache_hit", workerId: worker.config.workerId, requestId: request.requestId, reusedTokens });
        } else if (trace) {
          trace.push({ t: nowUs, kind: "cache_miss", workerId: worker.config.workerId, requestId: request.requestId });
        }
        if (uncachedTokens === 0) decodingCount += 1;
      }
      worker.queue.shift();
      worker.queuedPromptTokens -= request.promptTokens.length;
      worker.queuedDecodeSteps -= request.outputTokenHint - 1;
      batch.push({ request, prefillStartUs: nowUs, firstTokenUs: null, reservation, emittedTokens: 0 });
      prefillTokens += uncachedTokens;
    }
    if (!batch.length) return null;
    const durationUs = iterationUs(worker.config.latency, prefillTokens, decodingCount);
    worker.inFlight = { workerId: worker.config.workerId, sequences: batch, startedAtUs: nowUs };
    worker.peakBatchSize = Math.max(worker.peakBatchSize, batch.length);
    if (trace) {
      const occ = cache ? cache.occupancy() : null;
      trace.push({
        t: nowUs, kind: "iter_start", workerId: worker.config.workerId,
        batch: batch.length, endUs: nowUs + durationUs,
        usedBlocks: occ ? occ.usedBlocks : 0, capacityBlocks: occ ? occ.capacityBlocks : 0,
        pinnedBlocks: occ ? occ.pinnedBlocks : 0, queue: worker.queue.length,
      });
    }
    return [nowUs + durationUs, worker.inFlight];
  }

  function finishIteration(worker, iteration, nowUs, timings) {
    worker.inFlight = null;
    const cache = worker.cache;
    for (const seq of iteration.sequences) {
      if (seq.firstTokenUs === null) {
        seq.firstTokenUs = nowUs;
        if (cache && seq.reservation) cache.commit(seq.reservation);
      }
      seq.emittedTokens += 1;
      if (seq.emittedTokens < seq.request.outputTokenCount) {
        worker.decoding.push(seq);
      } else {
        if (cache && seq.reservation) cache.release(seq.reservation);
        const r = seq.request;
        timings.push({
          requestId: r.requestId,
          workerId: worker.config.workerId,
          arrivalUs: r.arrivalUs,
          prefillStartUs: seq.prefillStartUs,
          firstTokenUs: seq.firstTokenUs,
          completionUs: nowUs,
          promptTokenCount: r.promptTokens.length,
          outputTokenCount: r.outputTokenCount,
        });
        if (trace) {
          const occ = cache ? cache.occupancy() : null;
          trace.push({
            t: nowUs, kind: "complete", workerId: worker.config.workerId, requestId: r.requestId,
            usedBlocks: occ ? occ.usedBlocks : 0, capacityBlocks: occ ? occ.capacityBlocks : 0,
            pinnedBlocks: occ ? occ.pinnedBlocks : 0,
          });
        }
      }
    }
  }

  function crash(worker, nowUs, failures) {
    worker.preCrashLoad = { load: observe(worker, null, nowUs), observedAtUs: nowUs };
    const wid = worker.config.workerId;
    const active = worker.inFlight === null ? worker.decoding : worker.inFlight.sequences;
    for (const item of active) {
      failures.push({ requestId: item.request.requestId, workerId: wid, failedAtUs: nowUs, reason: "crashed_in_flight", emittedTokens: item.emittedTokens });
    }
    for (const item of worker.queue) {
      failures.push({ requestId: item.request.requestId, workerId: wid, failedAtUs: nowUs, reason: "crashed_queued", emittedTokens: 0 });
    }
    worker.online = false;
    worker.inFlight = null;
    worker.decoding = [];
    worker.queue = [];
    worker.queuedPromptTokens = 0;
    worker.queuedDecodeSteps = 0;
    worker.epoch += 1;
    worker.cacheRevision = 0;
    if (worker.cache) worker.cache.reset();
  }

  function selectWorker(request, eligible) {
    const prefixes = new Map();
    const probes = new Map();
    const obs = [];
    for (const worker of eligible) {
      const config = worker.config;
      let observation = null;
      if (config.cache) {
        const size = config.cache.blockSizeTokens;
        if (!prefixes.has(size)) {
          prefixes.set(size, prefixKeys(request.promptTokens, size, request.cacheNamespace));
        }
        const prefix = prefixes.get(size);
        observation = routerIndex.observe(config.workerId, prefix, request.arrivalUs);
        probes.set(config.workerId, [prefix, observation]);
      }
      obs.push(observe(worker, observation, request.arrivalUs));
    }
    const routingRequest = {
      requestId: request.requestId,
      arrivalUs: request.arrivalUs,
      promptTokenCount: request.promptTokens.length,
      outputTokenHint: request.outputTokenHint,
      slo: request.slo,
    };
    const chosen = policy.select(routingRequest, obs);
    return [chosen, probes.get(chosen) || null];
  }

  let nowUs = 0;
  let finishedAtUs = 0;
  let lastDeliveryUs = null;
  const timings = [];
  const cacheTimings = [];
  const rejected = [];
  const routingDecisions = [];
  const failures = [];
  let staleUpdates = 0;

  while (events.size) {
    nowUs = events.peekTime();
    const completedWorkers = new Map();
    const arriving = [];
    while (events.size && events.peekTime() === nowUs) {
      const [, , event] = events.pop();
      if (event._t === "cacheUpdate") {
        if (routerIndex.apply(event.update)) lastDeliveryUs = nowUs;
        else staleUpdates += 1;
        continue;
      }
      if (event._t === "crash" || event._t === "discover" || event._t === "recover") {
        const worker = workerStates.get(event.workerId);
        if (event._t === "crash") {
          if (worker.inFlight !== null) accountIteration(worker, worker.inFlight, nowUs, 0);
          const before = failures.length;
          crash(worker, nowUs, failures);
          if (failures.length > before) finishedAtUs = nowUs;
        } else if (event._t === "discover") {
          worker.visible = false;
          worker.preCrashLoad = null;
          if (worker.cache) routerIndex.reset(event.workerId, worker.epoch);
        } else {
          worker.online = true;
          worker.visible = true;
        }
        continue;
      }
      if (event._t === "iteration") {
        const worker = workerStates.get(event.iteration.workerId);
        if (worker.inFlight !== event.iteration) continue;
        finishedAtUs = nowUs;
        completedWorkers.set(event.iteration.workerId, worker);
        accountIteration(worker, event.iteration, nowUs, event.iteration.sequences.length);
        finishIteration(worker, event.iteration, nowUs, timings);
        publishCache(worker, nowUs);
      } else {
        arriving.push(event.payload);
      }
    }

    const touched = new Map();
    for (const arrival of arriving) {
      finishedAtUs = nowUs;
      let probe = null;
      let request, workerId;
      if (!policy) {
        request = arrival.request;
        workerId = arrival.workerId;
      } else {
        request = arrival;
        const eligible = planned.length ? candidates.filter((w) => w.visible) : candidates;
        if (!eligible.length) {
          failures.push({ requestId: request.requestId, workerId: null, failedAtUs: nowUs, reason: "no_available_workers", emittedTokens: 0 });
          continue;
        }
        [workerId, probe] = selectWorker(request, eligible);
        routingDecisions.push({ requestId: request.requestId, arrivalUs: nowUs, workerId });
        if (trace) {
          trace.push({ t: nowUs, kind: "route", requestId: request.requestId, workerId, promptTokens: request.promptTokens.length, slo: request.slo ? request.slo.className || null : null });
        }
      }
      const worker = workerStates.get(workerId);
      if (!worker.online) {
        failures.push({ requestId: request.requestId, workerId, failedAtUs: nowUs, reason: "worker_down", emittedTokens: 0 });
        continue;
      }
      touched.set(workerId, worker);
      const rej = enqueue(worker, request, probe);
      if (rej) rejected.push(rej);
    }

    for (const [k, w] of completedWorkers) touched.set(k, w);
    for (const worker of touched.values()) {
      const cache = window && window.startUs <= nowUs && nowUs < window.endUs ? worker.cache : null;
      const prevEvictions = cache ? cache.evictions : 0;
      const it = startIteration(worker, nowUs);
      if (cache) activity.get(worker.config.workerId).evictedBlocks += cache.evictions - prevEvictions;
      if (it) {
        const [finishUs, payload] = it;
        events.push([finishUs, order++, { _t: "iteration", iteration: payload }]);
        publishCache(worker, nowUs);
      }
    }
  }

  // worker cache summary
  let cacheRun = null;
  if (cacheConfigs.size) {
    const workerCacheStats = [];
    for (const [wid, worker] of workerStates) {
      const cache = worker.cache;
      if (cache) {
        const observed = routerIndex.observe(wid, [], nowUs);
        workerCacheStats.push({
          workerId: wid,
          occupancy: cache.occupancy(),
          peakUsedBlocks: cache.peakUsedBlocks,
          evictions: cache.evictions,
          publishedRevision: worker.cacheRevision,
          routerOccupancy: observed.occupancy,
          routerRevision: observed.revision,
        });
      }
    }
    cacheRun = { requests: cacheTimings, rejectedRequests: rejected, workers: workerCacheStats, lastDeliveryUs };
  }

  const workerTimings = [];
  for (const [wid, worker] of workerStates) {
    workerTimings.push({ workerId: wid, busyUs: worker.busyUs, peakBatchSize: worker.peakBatchSize });
  }

  let windowStats = null;
  if (window) {
    const ws = [];
    for (const [k, v] of activity) {
      ws.push({ workerId: k, busyUs: v.busyUs, outputTokens: v.outputTokens, evictedBlocks: v.evictedBlocks });
    }
    windowStats = { window, workers: ws };
  }

  return {
    finishedAtUs,
    requests: timings,
    workers: workerTimings,
    cache: cacheRun,
    routing: policy ? routingDecisions : null,
    window: windowStats,
    faults: planned.length ? { outages: planned, failures, staleCacheUpdates: staleUpdates } : null,
    trace,
  };
}
