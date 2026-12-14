// sim.js — faithful browser port of the repository's synthetic DGP, estimators
// and budgeted allocator. Validated against deterministic Python fixtures
// (see data/fixtures.json and js/validate.js).
//
// Source of truth in the repository:
//   src/causal_ml_treatment_optimization/data/synthetic.py
//   docs/learning/synthetic-dgp.md
//   src/causal_ml_treatment_optimization/policies/allocation.py
//
// SCOPE: this module powers the *synthetic educational playground*. The DGP,
// the naive estimator and the stratified backdoor-adjustment estimator are all
// computed in-browser on freshly simulated data. They are NOT the project's
// fitted LightGBM T-learner. Empirical findings come from data/evidence.json.

// ---------------------------------------------------------------------------
// Deterministic RNG. We mirror NumPy's *stream separation* (independent streams
// for features, treatment, outcome) rather than NumPy's exact bit generator, so
// browser draws differ from Python draws. Aggregate quantities (true ATE, and
// the sign/scale of confounding bias) match the Python fixtures closely; see
// validate.js for the tolerances actually checked.
// ---------------------------------------------------------------------------

// mulberry32: small, fast, seedable 32-bit PRNG with good enough quality for a
// visual simulation.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box–Muller standard normal from a uniform generator.
function makeNormal(rand) {
  let spare = null;
  return function () {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0, v = 0, s = 0;
    do {
      u = rand() * 2 - 1;
      v = rand() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    const mul = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * mul;
    return u * mul;
  };
}

function sigmoid(z) {
  // Numerically stable logistic sigmoid.
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

// Effect shapes h(X) from synthetic.py::_effect_shape. group codes a=0,b=1,c=2.
function effectShape(effect, x0, x1, x2, group) {
  switch (effect) {
    case 'constant':
      return 1;
    case 'linear':
      return 0.6 * x0 + 0.4 * x1;
    case 'sparse':
      return group === 2 && x2 > 0.5 ? x0 : 0;
    case 'rare_high': {
      const nonlinear =
        0.55 * Math.sin(Math.PI * x0) + 0.3 * x1 * x2 + 0.15 * (group - 1);
      return group === 2 && x1 > 0.7 ? 1 : 0.4 * nonlinear;
    }
    case 'nonlinear':
    default:
      return 0.55 * Math.sin(Math.PI * x0) + 0.3 * x1 * x2 + 0.15 * (group - 1);
  }
}

// Default config mirrors SyntheticConfig defaults used by the playground.
export const DEFAULT_CONFIG = {
  n_samples: 2000,
  seed: 7,
  assignment: 'observational', // 'randomized' | 'observational'
  outcome: 'continuous',        // 'continuous' | 'binary'
  effect: 'constant',
  effect_scale: 0.6,
  outcome_intercept: 0.0,
  noise_std: 1.0,
  randomized_propensity: 0.5,
  treatment_logit_intercept: 0.0,
  observed_confounding: 2.0,
  hidden_confounding: 0.0,
};

// generate_synthetic: port of synthetic.py::generate_synthetic.
// Returns observed arrays plus oracle truth (cate, propensity, arm means).
export function generateSynthetic(cfg) {
  const c = { ...DEFAULT_CONFIG, ...cfg };
  const n = c.n_samples;

  // Independent streams keyed off the run seed, echoing SeedSequence.spawn(4).
  const featureRand = mulberry32(c.seed * 4 + 1);
  const treatmentRand = mulberry32(c.seed * 4 + 2);
  const outcomeRand = mulberry32(c.seed * 4 + 3);
  const featureNormal = makeNormal(mulberry32(c.seed * 4 + 11));
  const outcomeNormal = makeNormal(mulberry32(c.seed * 4 + 13));

  const x0 = new Float64Array(n);
  const x1 = new Float64Array(n);
  const x2 = new Float64Array(n);
  const group = new Int8Array(n);
  const hiddenSign = new Int8Array(n);
  const treatment = new Int8Array(n);
  const outcome = new Float64Array(n);
  const cate = new Float64Array(n);
  const propensity = new Float64Array(n);
  const assignmentProb = new Float64Array(n);
  const meanControl = new Float64Array(n);
  const meanTreated = new Float64Array(n);

  const gamma = c.hidden_confounding;

  for (let i = 0; i < n; i++) {
    const a0 = featureRand() * 2 - 1;
    const a1 = featureRand() * 2 - 1;
    const a2 = featureRand() * 2 - 1;
    x0[i] = a0;
    x1[i] = a1;
    x2[i] = a2;
    const g = Math.floor(featureRand() * 3);
    group[i] = g;
    const u = featureRand() < 0.5 ? -1 : 1;
    hiddenSign[i] = u;

    const risk = 0.8 * a0 - 0.6 * a1 + 0.4 * (g - 1);

    let e, aProb;
    if (c.assignment === 'randomized') {
      e = c.randomized_propensity;
      aProb = e;
    } else {
      const eta = c.treatment_logit_intercept + c.observed_confounding * risk;
      aProb = sigmoid(eta + gamma * u);
      e = 0.5 * (sigmoid(eta - gamma) + sigmoid(eta + gamma));
    }
    propensity[i] = e;
    assignmentProb[i] = aProb;
    treatment[i] = treatmentRand() < aProb ? 1 : 0;

    const delta = c.effect_scale * effectShape(c.effect, a0, a1, a2, g);
    cate[i] = delta;
    const baseline = c.outcome_intercept + risk + 0.5 * a0 * a2 + 0.4 * a2 * a2;

    if (c.outcome === 'binary') {
      const sharedMass = 1 - Math.abs(delta);
      const controlFloor = Math.max(-delta, 0);
      const treatedFloor = Math.max(delta, 0);
      const sharedMean =
        sharedMass * 0.5 * (sigmoid(baseline - gamma) + sigmoid(baseline + gamma));
      meanControl[i] = controlFloor + sharedMean;
      meanTreated[i] = treatedFloor + sharedMean;
      const obsProb =
        (treatment[i] === 1 ? treatedFloor : controlFloor) +
        sharedMass * sigmoid(baseline + gamma * u);
      outcome[i] = outcomeRand() < obsProb ? 1 : 0;
    } else {
      meanControl[i] = baseline;
      meanTreated[i] = baseline + delta;
      const noise = c.noise_std * outcomeNormal();
      outcome[i] = baseline + gamma * u + treatment[i] * delta + noise;
    }
  }
  // featureNormal reserved for optional irrelevant features; unused here.
  void featureNormal;

  return {
    config: c,
    n,
    x0, x1, x2, group, treatment, outcome,
    truth: { cate, propensity, assignmentProb, meanControl, meanTreated },
  };
}

// --- Estimators used by the playground ------------------------------------

export function mean(arr, idx) {
  if (idx) {
    let s = 0;
    for (const i of idx) s += arr[i];
    return idx.length ? s / idx.length : NaN;
  }
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return arr.length ? s / arr.length : NaN;
}

// Naive association: difference in observed outcome means by arm.
export function naiveAte(sample) {
  const t = [], c = [];
  for (let i = 0; i < sample.n; i++) (sample.treatment[i] ? t : c).push(i);
  return mean(sample.outcome, t) - mean(sample.outcome, c);
}

// Stratified backdoor adjustment on observed confounders that drive r(X):
// stratum = group x sign(x0) x sign(x1). Weight each stratum's within-stratum
// difference in means by the stratum share. Mirrors showcase_fixtures.py.
// Returns { ate, strataCovered, strataTotal }.
export function adjustedAte(sample) {
  const buckets = new Map();
  for (let i = 0; i < sample.n; i++) {
    const key = sample.group[i] * 4 + (sample.x0[i] >= 0 ? 2 : 0) + (sample.x1[i] >= 0 ? 1 : 0);
    let b = buckets.get(key);
    if (!b) {
      b = { tSum: 0, tN: 0, cSum: 0, cN: 0, n: 0 };
      buckets.set(key, b);
    }
    b.n++;
    if (sample.treatment[i]) { b.tSum += sample.outcome[i]; b.tN++; }
    else { b.cSum += sample.outcome[i]; b.cN++; }
  }
  let num = 0, den = 0, covered = 0;
  for (const b of buckets.values()) {
    if (b.tN > 0 && b.cN > 0) {
      const diff = b.tSum / b.tN - b.cSum / b.cN;
      num += diff * b.n;
      den += b.n;
      covered++;
    }
  }
  return { ate: den > 0 ? num / den : NaN, strataCovered: covered, strataTotal: buckets.size };
}

// IPW estimate using the oracle propensity (available in the simulation only).
// Hájek (self-normalized) form, clipped to avoid blow-up at the overlap edges.
export function ipwAte(sample, clip = 0.02) {
  let numT = 0, denT = 0, numC = 0, denC = 0;
  for (let i = 0; i < sample.n; i++) {
    const e = Math.min(1 - clip, Math.max(clip, sample.truth.propensity[i]));
    if (sample.treatment[i]) {
      const w = 1 / e;
      numT += w * sample.outcome[i];
      denT += w;
    } else {
      const w = 1 / (1 - e);
      numC += w * sample.outcome[i];
      denC += w;
    }
  }
  return numT / denT - numC / denC;
}

export function trueAte(sample) {
  return mean(sample.truth.cate);
}

// --- Budgeted allocator -----------------------------------------------------
// Port of policies/allocation.py. Supports uniform (top-k) and heterogeneous
// (0/1 knapsack) costs under a spend budget and a coverage cap. Only positive
// scores are eligible, matching the Python contract.

export function treatmentScores(effects, { objective = 'outcome', costs, conversionValue = 1 }) {
  const n = effects.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const cost = Array.isArray(costs) || ArrayBuffer.isView(costs) ? costs[i] : costs;
    out[i] = objective === 'net_value' ? conversionValue * effects[i] - cost : effects[i];
  }
  return out;
}

// Exact grouped 0/1 knapsack for the bundled heterogeneous-cost cases.
// For any fixed count from a cost tier, the optimal rows are that tier's
// highest positive scores. Enumerating counts across the (at most three) cost
// tiers is therefore exact and avoids a large item × count × budget DP table.
function knapsack(scores, costs, budget, capacity) {
  const byCost = new Map();
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] <= 0 || costs[i] > budget) continue;
    const key = Number(costs[i].toFixed(9));
    if (!byCost.has(key)) byCost.set(key, []);
    byCost.get(key).push({ i, value: scores[i] });
  }
  const groups = Array.from(byCost, ([cost, items]) => {
    items.sort((a, b) => b.value - a.value || a.i - b.i);
    const prefix = new Float64Array(items.length + 1);
    for (let k = 0; k < items.length; k++) prefix[k + 1] = prefix[k] + items[k].value;
    return { cost, items, prefix };
  }).sort((a, b) => a.cost - b.cost);

  if (groups.length > 3) {
    throw new Error('The browser exact allocator supports at most three distinct cost tiers');
  }
  while (groups.length < 3) groups.push({ cost: 0, items: [], prefix: new Float64Array(1) });
  const [g0, g1, g2] = groups;
  const maxCount = (g, remainingBudget, remainingCapacity) => Math.min(
    g.items.length,
    remainingCapacity,
    g.cost > 0 ? Math.floor((remainingBudget + 1e-9) / g.cost) : remainingCapacity,
  );

  let bestValue = 0;
  let bestCounts = [0, 0, 0];
  const k0Max = maxCount(g0, budget, capacity);
  for (let k0 = 0; k0 <= k0Max; k0++) {
    const budget1 = budget - k0 * g0.cost;
    const cap1 = capacity - k0;
    const k1Max = maxCount(g1, budget1, cap1);
    for (let k1 = 0; k1 <= k1Max; k1++) {
      const budget2 = budget1 - k1 * g1.cost;
      const cap2 = cap1 - k1;
      // Every candidate has a positive score, so for fixed k0 and k1 the best
      // feasible choice takes as many rows as possible from the final tier.
      const k2 = maxCount(g2, budget2, cap2);
      const value = g0.prefix[k0] + g1.prefix[k1] + g2.prefix[k2];
      if (value > bestValue + 1e-12) {
        bestValue = value;
        bestCounts = [k0, k1, k2];
      }
    }
  }
  return groups.flatMap((g, j) => g.items.slice(0, bestCounts[j]).map((item) => item.i));
}

// allocate: returns { selected:Set, count, spend, objectiveValue, method }.
export function allocate(scores, { budget, costs, maxFraction = 1.0, method = 'auto' }) {
  const n = scores.length;
  const costArr = Array.isArray(costs) || ArrayBuffer.isView(costs)
    ? Float64Array.from(costs)
    : Float64Array.from({ length: n }, () => costs);
  const capacity = Math.min(Math.floor(maxFraction * n + 1e-9), n);

  const candidates = [];
  for (let i = 0; i < n; i++) {
    if (scores[i] > 0 && costArr[i] <= budget) candidates.push(i);
  }
  const uniform = candidates.every((i) => costArr[i] === costArr[candidates[0]]);
  const actual = method === 'auto' ? (uniform ? 'top_k' : 'integer') : method;

  let chosen = [];
  if (capacity > 0) {
    if (actual === 'top_k') {
      const unitCost = candidates.length ? costArr[candidates[0]] : 1;
      const maxByBudget = unitCost > 0 ? Math.floor((budget + 1e-9) / unitCost) : capacity;
      const count = Math.min(capacity, maxByBudget);
      const sorted = candidates.slice().sort((a, b) => scores[b] - scores[a]);
      chosen = sorted.slice(0, count);
    } else {
      chosen = knapsack(scores, costArr, budget, capacity);
    }
  }
  const selected = new Set(chosen);
  let spend = 0, value = 0;
  for (const i of chosen) { spend += costArr[i]; value += scores[i]; }
  return { selected, count: chosen.length, spend, objectiveValue: value, method: actual };
}

export { sigmoid };
