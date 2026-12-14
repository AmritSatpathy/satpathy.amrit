// validate.js — checks the browser ports in sim.js against deterministic
// Python fixtures exported from the repository (data/fixtures.json).
//
// Two kinds of checks:
//   1. ESTIMATOR DIRECTION/MAGNITUDE on freshly simulated data. The browser RNG
//      is not NumPy's, so we do NOT expect per-row equality. We check the
//      *scientific* invariants that must hold in any correct implementation:
//      true ATE recovered exactly, randomized naive ~ true, confounded naive
//      strongly biased, backdoor adjustment much closer to truth.
//   2. ALLOCATOR EXACT MATCH. The allocator is deterministic given scores and
//      costs, so the JS knapsack/top-k must reproduce the Python selections,
//      spend, count and objective value on the shared fixture vectors.

import { generateSynthetic, naiveAte, adjustedAte, trueAte, treatmentScores, allocate } from './sim.js';

export async function runValidation() {
  const res = await fetch('./data/fixtures.json');
  const fx = await res.json();
  const checks = [];

  // ---- Estimator invariants on browser-simulated data --------------------
  for (const pcase of fx.playground.cases) {
    const cfg = pcase.config;
    const sample = generateSynthetic(cfg);
    const tAte = trueAte(sample);
    const naive = naiveAte(sample);
    const adj = adjustedAte(sample).ate;

    // true ATE must equal the configured constant effect exactly (effect=constant).
    checks.push(check(
      `[${pcase.label}] true ATE == effect_scale`,
      Math.abs(tAte - cfg.effect_scale) < 1e-9,
      `true=${tAte.toFixed(6)} expected=${cfg.effect_scale}`
    ));

    if (pcase.label === 'randomized') {
      // randomization => naive is close to truth (sampling error only).
      checks.push(check(
        '[randomized] naive within 0.1 of true ATE',
        Math.abs(naive - tAte) < 0.1,
        `naive=${naive.toFixed(4)} true=${tAte.toFixed(4)}`
      ));
    }
    if (pcase.label === 'confounded') {
      // positive observed confounding inflates naive well above the true ATE,
      // as in the Python fixture (naive ~1.26 vs true 0.60).
      checks.push(check(
        '[confounded] naive strongly upward-biased (> true + 0.3)',
        naive > tAte + 0.3,
        `naive=${naive.toFixed(4)} true=${tAte.toFixed(4)}`
      ));
      // backdoor adjustment removes most of that bias.
      checks.push(check(
        '[confounded] adjustment closer to truth than naive',
        Math.abs(adj - tAte) < Math.abs(naive - tAte),
        `|adj-true|=${Math.abs(adj - tAte).toFixed(4)} |naive-true|=${Math.abs(naive - tAte).toFixed(4)}`
      ));
      // direction sanity vs the Python reference magnitudes.
      checks.push(check(
        '[confounded] python ref: naive ~1.255, adjusted ~0.721',
        Math.abs(pcase.naive_ate - 1.255) < 0.01 && Math.abs(pcase.adjusted_ate - 0.721) < 0.01,
        `py naive=${pcase.naive_ate.toFixed(4)} py adj=${pcase.adjusted_ate.toFixed(4)}`
      ));
    }
  }

  // ---- Allocator exact match ---------------------------------------------
  const a = fx.allocator;
  const effect = a.effect;
  const cv = a.conversion_value;
  for (const r of a.results) {
    const costs = r.cost === 'uniform' ? 1.0 : a.group_cost;
    const scores = treatmentScores(effect, { objective: r.objective, costs, conversionValue: cv });
    const out = allocate(scores, { budget: r.budget, costs, maxFraction: r.max_fraction });
    const gotIdx = Array.from(out.selected).sort((x, y) => x - y);
    const wantIdx = r.selected_indices.slice().sort((x, y) => x - y);
    const sameSet = gotIdx.length === wantIdx.length && gotIdx.every((v, i) => v === wantIdx[i]);
    const sameVal = Math.abs(out.objectiveValue - r.objective_value) < 1e-6;
    const sameSpend = Math.abs(out.spend - r.spend) < 1e-9;
    checks.push(check(
      `alloc ${r.objective}/${r.cost} B=${r.budget} f=${r.max_fraction}`,
      sameSet && sameVal && sameSpend,
      sameSet
        ? `value Δ=${(out.objectiveValue - r.objective_value).toExponential(1)}, spend Δ=${(out.spend - r.spend).toExponential(1)}`
        : `selection mismatch: got [${gotIdx}] want [${wantIdx}]`
    ));
  }

  const passed = checks.filter((c) => c.ok).length;
  return { checks, passed, total: checks.length };
}

function check(name, ok, detail) {
  return { name, ok, detail };
}
