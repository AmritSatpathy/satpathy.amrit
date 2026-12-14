// Port of kv_router.benchmarks.metrics: fixed-window activity and drained
// request-cohort metrics. Quantiles use the same linear interpolation between
// sorted samples as metrics.py distribution().

export function distribution(values) {
  const samples = [...values].sort((a, b) => a - b);
  if (!samples.length) return { count: 0, mean: null, p50: null, p95: null, p99: null };
  const quantile = (frac) => {
    const index = frac * (samples.length - 1);
    const lower = Math.floor(index);
    const upper = Math.min(lower + 1, samples.length - 1);
    return samples[lower] + (index - lower) * (samples[upper] - samples[lower]);
  };
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  return { count: samples.length, mean, p50: quantile(0.5), p95: quantile(0.95), p99: quantile(0.99) };
}

function ratio(num, den) {
  return den ? num / den : null;
}

function tpotUs(timing) {
  if (timing.outputTokenCount === 1) return null;
  return (timing.completionUs - timing.firstTokenUs) / (timing.outputTokenCount - 1);
}
function ttftUs(t) {
  return t.firstTokenUs - t.arrivalUs;
}
function endToEndUs(t) {
  return t.completionUs - t.arrivalUs;
}
function queueWaitUs(t) {
  return t.prefillStartUs - t.arrivalUs;
}

export function meetsSlo(request, timing) {
  const slo = request.slo;
  if (!slo) return true;
  const tp = tpotUs(timing);
  return (
    (slo.ttftUs == null || ttftUs(timing) <= slo.ttftUs) &&
    (slo.tpotUs == null || tp === null || tp <= slo.tpotUs) &&
    (slo.endToEndUs == null || endToEndUs(timing) <= slo.endToEndUs)
  );
}

function pstdev(xs) {
  if (!xs.length) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length;
  return Math.sqrt(v);
}

// trace: { durationUs, entries:[{request, className}] }
// result: output of simulate() with a window and (optionally) cache/faults
// workerLatencies: Map workerId -> {prefillUsPerToken, decodeUsPerToken} for savings
export function summarize(trace, result, workerLatencies = null) {
  const measured = result.window;
  if (!measured || measured.window.endUs > trace.durationUs) {
    throw new Error("metrics require a window inside the trace horizon");
  }
  const window = measured.window;
  const durationUs = window.endUs - window.startUs;
  const seconds = durationUs / 1_000_000;
  const inWindow = (t) => window.startUs <= t && t < window.endUs;

  const cohort = trace.entries.filter((e) => inWindow(e.request.arrivalUs));
  const completed = new Map(result.requests.map((t) => [t.requestId, t]));
  const failures = new Map((result.faults ? result.faults.failures : []).map((f) => [f.requestId, f]));
  const rejected = new Map((result.cache ? result.cache.rejectedRequests : []).map((r) => [r.requestId, r.rejectedAtUs]));

  const times = [];
  let satisfied = 0;
  let satisfiedInWindow = 0;
  let rejectedCount = 0;
  const byClass = new Map();
  for (const entry of cohort) {
    const request = entry.request;
    const timing = completed.get(request.requestId) || null;
    const met = timing !== null && meetsSlo(request, timing);
    if (!byClass.has(entry.className)) byClass.set(entry.className, []);
    byClass.get(entry.className).push([timing !== null, met]);
    if (rejected.has(request.requestId)) rejectedCount += 1;
    if (timing !== null) {
      times.push(timing);
      if (met) satisfied += 1;
      if (met && inWindow(timing.completionUs)) satisfiedInWindow += 1;
    }
  }

  const classes = {};
  for (const [name, outcomes] of byClass) {
    const metCount = outcomes.filter(([, m]) => m).length;
    classes[name] = {
      offeredRequests: outcomes.length,
      completedRequests: outcomes.filter(([d]) => d).length,
      sloMetRequests: metCount,
      sloAttainment: ratio(metCount, outcomes.length),
    };
  }

  const cohortMetrics = {
    offeredRequests: cohort.length,
    completedRequests: times.length,
    failedRequests: cohort.length - times.length,
    rejectedRequests: rejectedCount,
    offeredRequestsPerS: cohort.length / seconds,
    sloMetRequests: satisfied,
    sloAttainment: ratio(satisfied, cohort.length),
    sloGoodputRequestsPerS: satisfied / seconds,
    inWindowSloGoodputRequestsPerS: satisfiedInWindow / seconds,
    ttftUs: distribution(times.map(ttftUs)),
    endToEndUs: distribution(times.map(endToEndUs)),
    tpotUs: distribution(times.map(tpotUs).filter((x) => x !== null)),
    queueWaitUs: distribution(times.map(queueWaitUs)),
    classes,
  };

  // outstanding at end
  const terminalBeforeEnd = new Set();
  for (const t of result.requests) if (t.completionUs < window.endUs) terminalBeforeEnd.add(t.requestId);
  for (const [k, at] of rejected) if (at < window.endUs) terminalBeforeEnd.add(k);
  for (const [k, f] of failures) if (f.failedAtUs < window.endUs) terminalBeforeEnd.add(k);
  let outstanding = 0;
  for (const entry of trace.entries) {
    if (entry.request.arrivalUs < window.endUs && !terminalBeforeEnd.has(entry.request.requestId)) outstanding += 1;
  }

  const workers = measured.workers.map((w) => ({
    workerId: w.workerId,
    busyUs: w.busyUs,
    utilization: w.busyUs / durationUs,
    outputTokens: w.outputTokens,
    evictedBlocks: w.evictedBlocks,
  }));
  const utilizations = workers.map((w) => w.utilization);
  const completedInWindow = result.requests.filter((t) => inWindow(t.completionUs)).length;
  const outputTokens = workers.reduce((a, w) => a + w.outputTokens, 0);
  const evictions = workers.reduce((a, w) => a + w.evictedBlocks, 0);
  const activity = {
    startUs: window.startUs,
    endUs: window.endUs,
    completedRequests: completedInWindow,
    outputTokens,
    outstandingRequestsAtEnd: outstanding,
    requestThroughputPerS: completedInWindow / seconds,
    outputTokenThroughputPerS: outputTokens / seconds,
    evictedBlocks: evictions,
    evictionsPerS: evictions / seconds,
    meanWorkerUtilization: utilizations.reduce((a, b) => a + b, 0) / utilizations.length,
    workerUtilizationStddev: pstdev(utilizations),
    workers,
  };

  // cache metrics
  const prefillLengths = new Map(times.map((t) => [t.requestId, t.promptTokenCount]));
  for (const entry of cohort) {
    const f = failures.get(entry.request.requestId);
    if (f && f.reason === "crashed_in_flight") prefillLengths.set(entry.request.requestId, entry.request.promptTokens.length);
  }
  const cacheRequests = result.cache ? result.cache.requests.filter((r) => prefillLengths.has(r.requestId)) : [];
  const inputTokens = [...prefillLengths.values()].reduce((a, b) => a + b, 0);
  const reusedTokens = cacheRequests.reduce((a, r) => a + r.reusedPromptTokens, 0);
  const ages = cacheRequests.map((r) => r.observedOnArrival.ageUs).filter((a) => a !== null && a !== undefined);
  let modeledSavings = null;
  if (workerLatencies) {
    modeledSavings = 0;
    for (const r of cacheRequests) {
      const f = failures.get(r.requestId);
      if (r.reusedPromptTokens === 0 || (f && f.emittedTokens === 0)) continue;
      const model = workerLatencies.get(r.workerId);
      modeledSavings += r.reusedPromptTokens * model.prefillUsPerToken;
      if (r.reusedPromptTokens === prefillLengths.get(r.requestId)) modeledSavings -= model.decodeUsPerToken;
    }
  }
  const cacheMetrics = {
    promptTokensAtPrefill: inputTokens,
    prefillTokensAvoided: reusedTokens,
    modeledPrefillSavingsUs: modeledSavings,
    tokenHitRatio: ratio(reusedTokens, inputTokens),
    meanObservedMinusRealizedTokens: cacheRequests.length
      ? cacheRequests.reduce((a, r) => a + (r.observedOnArrival.matchedTokens - r.reusedPromptTokens), 0) / cacheRequests.length
      : null,
    meanMetadataAgeUs: ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null,
  };

  return { cohort: cohortMetrics, activity, cache: cacheMetrics };
}
