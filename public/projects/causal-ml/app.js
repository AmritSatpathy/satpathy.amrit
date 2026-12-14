// app.js — orchestration for the causal ML showcase. ES module, no dependencies.
import {
  generateSynthetic, naiveAte, adjustedAte, ipwAte, trueAte,
  treatmentScores, allocate,
} from './js/sim.js';
import {
  scatter, barsWithIntervals, lineChart, histogram, coverageScatter, calibrationChart,
  palette, fmt,
} from './js/charts.js';
import { renderDag, DAG_LEGEND } from './js/dag.js';
import { runValidation } from './js/validate.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

let EVIDENCE = null;
let DIAGNOSTIC = null;

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
function initTheme() {
  const saved = localStorage.getItem('showcase-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
  $('#themeToggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('showcase-theme', next);
    rerenderAll();
  });
}

const rerenderers = [];
function onRerender(fn) { rerenderers.push(fn); }
function rerenderAll() { rerenderers.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } }); }

// ---------------------------------------------------------------------------
// Hero headline from genuine evidence
// ---------------------------------------------------------------------------
function renderHero() {
  const p = EVIDENCE.primary.paired_tuned_minus_point;
  $('#heroHeadline').innerHTML =
    `<div class="big">${fmt(p.mean, 3)} outcomes / 1,000</div>` +
    `<div class="muted small">Validation-tuned uncertainty penalty vs. point uplift, ` +
    `95% paired interval [${fmt(p.lower, 3)}, ${fmt(p.upper, 3)}] over ${p.replicates} replicates. ` +
    `The penalty <strong>reduced</strong> incremental outcomes in the frozen study — a negative, honestly reported finding.</div>`;
}

// ---------------------------------------------------------------------------
// 1. Playground
// ---------------------------------------------------------------------------
function readPlaygroundConfig() {
  const prevalence = +$('#pgPrev').value;
  return {
    n_samples: +$('#pgN').value,
    seed: +$('#pgSeed').value,
    assignment: $('input[name="pgAssign"]:checked').value,
    outcome: 'continuous',
    effect: 'constant',
    effect_scale: +$('#pgEffect').value,
    outcome_intercept: 0,
    noise_std: +$('#pgNoise').value,
    randomized_propensity: prevalence,
    observed_confounding: +$('#pgConf').value,
    treatment_logit_intercept: Math.log(prevalence / (1 - prevalence)),
    hidden_confounding: +$('input[name="pgHidden"]:checked').value,
  };
}

function estimateCard(cls, label, value, note, dotColor) {
  return `<div class="estimate ${cls}">
    <div class="elabel">${dotColor ? `<span class="dot" style="background:${dotColor}"></span>` : ''}${label}</div>
    <div class="evalue">${value}</div>
    <div class="enote">${note}</div>
  </div>`;
}

function renderPlayground() {
  const cfg = readPlaygroundConfig();
  const randomized = cfg.assignment === 'randomized';
  const hidden = cfg.hidden_confounding > 0;

  // sync outputs
  $('#pgNVal').textContent = cfg.n_samples;
  $('#pgConfVal').textContent = cfg.observed_confounding.toFixed(2);
  $('#pgEffectVal').textContent = cfg.effect_scale.toFixed(2);
  $('#pgNoiseVal').textContent = cfg.noise_std.toFixed(1);
  $('#pgPrevVal').textContent = cfg.randomized_propensity.toFixed(2);
  $('#pgSeedVal').textContent = cfg.seed;
  // disable confounding strength in randomized mode (it has no effect there)
  $('#pgConf').disabled = randomized;

  const sample = generateSynthetic(cfg);
  const tAte = trueAte(sample);
  const naive = naiveAte(sample);
  const adj = adjustedAte(sample);
  const ipw = ipwAte(sample);
  const bias = naive - tAte;
  let treatedCount = 0;
  for (const t of sample.treatment) treatedCount += t;
  const treatedPct = 100 * treatedCount / sample.n;

  const pal = palette();
  $('#pgEstimates').innerHTML =
    estimateCard('truth', 'True ATE (oracle)', fmt(tAte, 3), 'mean of τ(x), unobservable in practice', pal.oracle) +
    estimateCard('naive', 'Naive association', fmt(naive, 3), `difference in observed means · bias ${fmt(bias, 3)} · ${treatedPct.toFixed(1)}% treated`, pal.control) +
    estimateCard('adjusted', 'Backdoor-adjusted', fmt(adj.ate, 3), `stratified on G × sign(x0) × sign(x1) · ${adj.strataCovered}/${adj.strataTotal} strata`, pal.treated) +
    estimateCard('bias', 'IPW (oracle e)', fmt(ipw, 3), 'inverse-propensity weighted, Hájek form', pal.penalized);

  // scatter: outcome vs x0 colored by arm + arm mean trend lines
  const pts = [];
  for (let i = 0; i < sample.n; i++) {
    pts.push({ x: sample.x0[i], y: sample.outcome[i], t: sample.treatment[i] });
  }
  // binned arm means for trend overlay
  const lines = armTrendLines(sample, pal);
  scatter($('#pgScatter'), {
    points: pts, xLabel: 'x0', yLabel: 'observed outcome Y',
    colorBy: 'treatment', lines,
    legend: [
      { label: 'treated', color: pal.treated },
      { label: 'control', color: pal.control },
      { label: 'arm means', color: pal.text },
    ],
  });

  // captions / headline
  let story;
  if (randomized) {
    story = `Randomized assignment: the naive difference tracks the true ATE up to sampling error. The small gap ${fmt(bias, 3)} is noise, not confounding.`;
  } else if (hidden) {
    story = `Observational with hidden confounding ON: a latent cause U drives both treatment and outcome. The naive estimate is biased, and backdoor adjustment on observed X cannot fully remove it (bias remaining after adjustment: ${fmt(adj.ate - tAte, 3)}). No observational estimator is unbiased here.`;
  } else {
    story = `Observational assignment: r(X) pushes certain customers toward treatment, so the naive estimate is biased by ${fmt(bias, 3)}. Adjusting for the observed confounders recovers an estimate near the truth (residual ${fmt(adj.ate - tAte, 3)}).`;
  }
  $('#pgScatterCaption').textContent = story;
  $('#pgScatterTitle').textContent = `Outcome vs. x0 — ${randomized ? 'randomized' : 'observational'}${hidden ? ', hidden confounding' : ''}`;
}

function armTrendLines(sample, pal) {
  const bins = 12;
  const min = -1, max = 1, w = (max - min) / bins;
  const acc = Array.from({ length: bins }, () => ({ t: 0, tn: 0, c: 0, cn: 0 }));
  for (let i = 0; i < sample.n; i++) {
    let b = Math.floor((sample.x0[i] - min) / w);
    if (b < 0) b = 0; if (b >= bins) b = bins - 1;
    if (sample.treatment[i]) { acc[b].t += sample.outcome[i]; acc[b].tn++; }
    else { acc[b].c += sample.outcome[i]; acc[b].cn++; }
  }
  const tLine = [], cLine = [];
  for (let b = 0; b < bins; b++) {
    const x = min + (b + 0.5) * w;
    if (acc[b].tn > 0) tLine.push({ x, y: acc[b].t / acc[b].tn });
    if (acc[b].cn > 0) cLine.push({ x, y: acc[b].c / acc[b].cn });
  }
  return [
    { points: cLine, color: pal.control, width: 3 },
    { points: tLine, color: pal.treated, width: 3 },
  ];
}

function initPlayground() {
  $$('#playground input').forEach((inp) => inp.addEventListener('input', renderPlayground));
  onRerender(renderPlayground);
  renderPlayground();
}

// ---------------------------------------------------------------------------
// 2. Causal graph
// ---------------------------------------------------------------------------
function renderGraph() {
  const mode = $('input[name="dagMode"]:checked').value;
  const gamma = $('#dagHidden').checked ? 1.5 : 0;
  renderDag($('#dag'), $('#dagInfo'), { mode, gamma });
  $('#dagLegend').innerHTML = DAG_LEGEND.map((l) =>
    `<div class="row"><span class="swatch" style="background:${l.color}"></span>${l.label}</div>`).join('');
}

const ASSUMPTIONS = [
  { h: 'Consistency', p: 'Y = Y(T). The observed outcome equals the potential outcome under the realized arm. Verify treatment versions and the outcome window.' },
  { h: 'Exchangeability', p: '(Y(0),Y(1)) ⟂ T | X. Randomization supports it; in observational data, observed balance is a diagnostic, not proof.' },
  { h: 'Positivity / overlap', p: '0 < e(x) < 1 across the support. Strong confounding or a deterministic cutoff can destroy overlap and inflate variance.' },
  { h: 'No interference', p: "Each unit's outcome depends on its own assignment. Shared households or auctions can break this (SUTVA)." },
];

function initGraph() {
  $$('input[name="dagMode"]').forEach((r) => r.addEventListener('change', renderGraph));
  $('#dagHidden').addEventListener('change', renderGraph);
  $('#assumptions').innerHTML = ASSUMPTIONS.map((a) =>
    `<div class="assumption"><h4>${a.h}</h4><p>${a.p}</p></div>`).join('');
  onRerender(renderGraph);
  renderGraph();
}

// ---------------------------------------------------------------------------
// 3. Effect explorer
// ---------------------------------------------------------------------------
function renderEffects() {
  if (!DIAGNOSTIC) return;
  const group = $('input[name="efGroup"]:checked').value;
  const d = DIAGNOSTIC.diagnostic;
  const n = d.prediction.length;
  const pal = palette();

  const inGroup = (i) => {
    const e = d.propensity[i];
    switch (group) {
      case 'treated': return d.assignment[i] === 1;
      case 'control': return d.assignment[i] === 0;
      case 'weak': return e < 0.1 || e > 0.9;
      case 'adequate': return e >= 0.1 && e <= 0.9;
      case 'low': return e < 0.1;
      case 'high': return e > 0.9;
      default: return true;
    }
  };
  const labels = {
    all: ['ATE', 'all test rows'],
    treated: ['ATT', 'rows assigned treatment'],
    control: ['ATC', 'rows assigned control'],
    weak: ['CATE', 'weak-overlap stratum'],
    adequate: ['CATE', 'adequate-overlap stratum'],
    low: ['CATE', 'propensity below 0.1'],
    high: ['CATE', 'propensity above 0.9'],
  };
  const [estimand, groupLabel] = labels[group];
  const idx = Array.from({ length: n }, (_, i) => i).filter(inGroup);
  const trueMean = idx.reduce((s, i) => s + d.truth[i], 0) / idx.length;
  const predMean = idx.reduce((s, i) => s + d.prediction[i], 0) / idx.length;
  const rmse = Math.sqrt(idx.reduce((s, i) => s + (d.prediction[i] - d.truth[i]) ** 2, 0) / idx.length);
  const meanE = idx.reduce((s, i) => s + d.propensity[i], 0) / idx.length;

  $('#efEstimates').innerHTML =
    estimateCard('truth', `Oracle ${estimand}`, fmt(trueMean, 4), `${groupLabel} · synthetic ground truth`, pal.oracle) +
    estimateCard('adjusted', `Estimated ${estimand}`, fmt(predMean, 4), 'mean of genuine saved CATE predictions', pal.treated) +
    estimateCard('bias', 'Signed error', fmt(predMean - trueMean, 4), 'estimated minus oracle subgroup effect', pal.penalized) +
    estimateCard('naive', 'Subgroup PEHE', fmt(rmse, 4), `root-MSE convention · n=${idx.length}`, pal.control);

  $('#efMeta').innerHTML =
    `<strong>Frozen replicate</strong><br>${DIAGNOSTIC.provenance.case.replace(/_/g, ' ')} · seed ${DIAGNOSTIC.provenance.seed}<br>` +
    `test rows ${n} · selected λ=${DIAGNOSTIC.experiment.selected_penalty}<br>` +
    `mean propensity in selection ${fmt(meanE, 3)}<br>` +
    `overall weak-overlap share ${(100 * DIAGNOSTIC.experiment.weak_overlap_fraction).toFixed(1)}%`;

  const joint = [...d.truth, ...d.prediction];
  const jointMin = Math.min(...joint), jointMax = Math.max(...joint);
  const jointPad = 0.04 * (jointMax - jointMin);
  const domain = [jointMin - jointPad, jointMax + jointPad];
  const points = d.truth.map((truth, i) => ({
    x: truth,
    y: d.prediction[i],
    t: inGroup(i) ? 1 : 0,
    extra: `<br>propensity e(x): <b>${fmt(d.propensity[i], 3)}</b><br>assignment: <b>${d.assignment[i] ? 'treated' : 'control'}</b>`,
  }));
  scatter($('#efScatter'), {
    points,
    xLabel: 'oracle CATE τ(x)',
    yLabel: 'estimated CATE τ̂(x)',
    colorBy: group === 'all' ? 'single' : 'treatment',
    xDomain: domain,
    yDomain: domain,
    lines: [{ points: [{ x: domain[0], y: domain[0] }, { x: domain[1], y: domain[1] }], color: pal.axis, width: 2, dash: '5 4' }],
    legend: group === 'all'
      ? [{ label: 'all saved predictions', color: pal.accent }, { label: 'perfect agreement', color: pal.axis }]
      : [{ label: groupLabel, color: pal.treated }, { label: 'other rows', color: pal.control }, { label: 'perfect agreement', color: pal.axis }],
  });

  histogram($('#efHist'), {
    groups: [
      { label: `oracle ${estimand}`, color: pal.oracle, values: idx.map((i) => d.truth[i]) },
      { label: `estimated ${estimand}`, color: pal.treated, values: idx.map((i) => d.prediction[i]) },
    ],
    bins: 34,
    xLabel: 'treatment effect (outcome units)',
    title: `True vs. estimated effects — ${groupLabel}`,
    xDomain: domain,
  });

  calibrationChart($('#efCalibration'), {
    items: d.calibration.map((b) => ({
      count: b.count,
      prediction: b.mean_prediction,
      observed: b.observed_effect.value,
      lower: b.observed_effect.interval.lower,
      upper: b.observed_effect.interval.upper,
    })),
  });

  const curves = d.curves;
  const curveStep = Math.max(1, Math.floor(curves.fraction.length / 180));
  const gain = [], qini = [], random = [];
  const endGain = curves.gain[curves.gain.length - 1];
  for (let i = 0; i < curves.fraction.length; i += curveStep) {
    const x = curves.fraction[i];
    gain.push({ x, y: curves.gain[i] });
    qini.push({ x, y: curves.qini[i] });
    random.push({ x, y: x * endGain });
  }
  const last = curves.fraction.length - 1;
  if (gain[gain.length - 1].x !== curves.fraction[last]) {
    gain.push({ x: curves.fraction[last], y: curves.gain[last] });
    qini.push({ x: curves.fraction[last], y: curves.qini[last] });
    random.push({ x: curves.fraction[last], y: curves.fraction[last] * endGain });
  }
  lineChart($('#efUplift'), {
    series: [
      { label: 'cumulative gain', color: pal.treated, points: gain },
      { label: 'centered Qini', color: pal.penalized, points: qini },
      { label: 'random baseline', color: pal.axis, dash: '5 4', points: random },
    ],
    xLabel: 'top-ranked fraction treated',
    yLabel: 'outcomes per eligible row',
    xDomain: [0, 1],
  });

  $('#efProvenance').innerHTML =
    `<strong>Provenance:</strong> ${DIAGNOSTIC.provenance.note} Source digest ` +
    `<code>${DIAGNOSTIC.provenance.source_sha256}</code>. Overall saved PEHE ` +
    `${fmt(DIAGNOSTIC.experiment.cate_rmse, 4)}, heuristic interval coverage ` +
    `${(100 * DIAGNOSTIC.experiment.coverage).toFixed(1)}%, and mean width ` +
    `${fmt(DIAGNOSTIC.experiment.mean_interval_width, 3)}. Ground truth exists only because this replicate is synthetic.`;
}

function binnedArmDiff(sample) {
  // 2D-ish binning on (x0, group) to approximate a T-learner arm difference.
  const bins = 16, min = -1, max = 1, w = (max - min) / bins;
  const key = (i) => sample.group[i] * bins + Math.min(bins - 1, Math.max(0, Math.floor((sample.x0[i] - min) / w)));
  const acc = new Map();
  for (let i = 0; i < sample.n; i++) {
    const k = key(i);
    let a = acc.get(k);
    if (!a) { a = { t: 0, tn: 0, c: 0, cn: 0 }; acc.set(k, a); }
    if (sample.treatment[i]) { a.t += sample.outcome[i]; a.tn++; } else { a.c += sample.outcome[i]; a.cn++; }
  }
  const est = new Float64Array(sample.n);
  for (let i = 0; i < sample.n; i++) {
    const a = acc.get(key(i));
    est[i] = (a.tn > 0 && a.cn > 0) ? (a.t / a.tn - a.c / a.cn) : NaN;
  }
  // fill NaNs with population mean estimate
  let s = 0, n = 0;
  for (const v of est) if (isFinite(v)) { s += v; n++; }
  const m = n ? s / n : 0;
  for (let i = 0; i < est.length; i++) if (!isFinite(est[i])) est[i] = m;
  return est;
}

function initEffects() {
  $$('#effects input').forEach((inp) => inp.addEventListener('input', renderEffects));
  onRerender(renderEffects);
  renderEffects();
}

// ---------------------------------------------------------------------------
// 4. Policy optimization (browser allocator on simulated cohort)
// ---------------------------------------------------------------------------
const GROUP_COST = [0.5, 1.0, 1.5];
const CONVERSION_VALUE = 16;

function policyCohort(seed) {
  const cfg = {
    n_samples: 600, seed, assignment: 'randomized', outcome: 'binary',
    effect: 'nonlinear', effect_scale: 0.3, outcome_intercept: -1.0,
    randomized_propensity: 0.5, observed_confounding: 0,
  };
  const sample = generateSynthetic(cfg);
  const est = binnedArmDiff(sample); // estimated CATE
  return { sample, est };
}

function policies(sample, est, costs, objective, budgetFraction, policySeed = 0) {
  const n = sample.n;
  const budget = budgetFraction * n * (Array.isArray(costs) ? avg(costs) : costs);
  const capacity = { maxFraction: budgetFraction };
  const truthCate = sample.truth.cate;

  // helper: true value of a selection set
  const valueOf = (sel) => {
    let v = 0;
    for (const i of sel) {
      v += objective === 'net_value' ? (CONVERSION_VALUE * truthCate[i] - (Array.isArray(costs) ? costs[i] : costs)) : truthCate[i];
    }
    return v;
  };

  // Treat everybody up to budget (feasible treat-all): just fill by cheapest/arbitrary up to cap & budget
  const allScores = new Float64Array(n).fill(1);
  const treatAll = allocate(allScores, { budget, costs, ...capacity });

  // Random policy: random positive scores
  const rng = mulberryLocal(policySeed + 999);
  const randScores = Float64Array.from({ length: n }, () => rng());
  const rand = allocate(randScores, { budget, costs, ...capacity });

  // Effect-targeting: score by estimated effect / net-value
  const estScores = treatmentScores(est, { objective, costs, conversionValue: CONVERSION_VALUE });
  const target = allocate(estScores, { budget, costs, ...capacity });

  // Oracle: score by TRUE effect
  const trueScores = treatmentScores(truthCate, { objective, costs, conversionValue: CONVERSION_VALUE });
  const oracle = allocate(trueScores, { budget, costs, ...capacity });
  const oracleVal = valueOf(oracle.selected);

  const rows = [
    { key: 'none', label: 'Treat nobody', sel: new Set(), spend: 0 },
    { key: 'all', label: 'Treat everybody (to budget)', sel: treatAll.selected, spend: treatAll.spend },
    { key: 'random', label: 'Random targeting', sel: rand.selected, spend: rand.spend },
    { key: 'target', label: 'Estimated-effect targeting', sel: target.selected, spend: target.spend },
    { key: 'oracle', label: 'Oracle (true effect)', sel: oracle.selected, spend: oracle.spend },
  ];
  return rows.map((r) => {
    const value = valueOf(r.sel);
    return { ...r, treated: r.sel.size, value, regret: oracleVal - value };
  });
}

function avg(a) { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : 0; }
function mulberryLocal(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function renderPolicy() {
  const budget = +$('#polBudget').value;
  const costKind = $('input[name="polCost"]:checked').value;
  const objective = $('input[name="polObj"]:checked').value;
  const seed = +$('#polSeed').value;
  $('#polBudgetVal').textContent = `${Math.round(budget * 100)}%`;
  $('#polSeedVal').textContent = seed;

  const { sample, est } = policyCohort(seed);
  const costs = costKind === 'uniform' ? 1.0 : Array.from(sample.group, (g) => GROUP_COST[g]);
  const pal = palette();
  const moneyBudget = budget * sample.n * (Array.isArray(costs) ? avg(costs) : costs);
  $('#polSolver').textContent = costKind === 'uniform'
    ? `Exact top-k · spend limit ${fmt(moneyBudget, 1)} · count cap ${Math.floor(budget * sample.n)}`
    : `Exact grouped 0/1 knapsack · spend limit ${fmt(moneyBudget, 1)} · count cap ${Math.floor(budget * sample.n)}`;

  // table at selected budget
  const rows = policies(sample, est, costs, objective, budget, seed);
  const tbody = $('#polTable tbody');
  tbody.innerHTML = rows.map((r) => {
    return `<tr>
      <td>${r.label}</td>
      <td class="num">${r.treated}</td>
      <td class="num">${fmt(r.spend, 1)}</td>
      <td class="num">${fmt(r.value, 3)}</td>
      <td class="num ${r.regret > 1e-9 ? 'neg' : 'pos'}">${fmt(r.regret, 3)}</td>
    </tr>`;
  }).join('');

  // curve across budgets
  const fractions = [];
  for (let f = 0.05; f <= 1.0001; f += 0.05) fractions.push(+f.toFixed(2));
  const seriesKeys = [
    { key: 'none', label: 'Treat nobody', color: pal.muted, dash: '3 3' },
    { key: 'all', label: 'Treat everybody', color: pal.control },
    { key: 'random', label: 'Random', color: pal.penalized, dash: '5 4' },
    { key: 'target', label: 'Estimated targeting', color: pal.treated },
    { key: 'oracle', label: 'Oracle', color: pal.oracle, width: 3 },
  ];
  const curveData = {};
  for (const sk of seriesKeys) curveData[sk.key] = [];
  for (const f of fractions) {
    const rws = policies(sample, est, costs, objective, f, seed);
    const byKey = Object.fromEntries(rws.map((r) => [r.key, r]));
    for (const sk of seriesKeys) curveData[sk.key].push({ x: f, y: byKey[sk.key].value });
  }
  lineChart($('#polCurve'), {
    series: seriesKeys.map((sk) => ({ label: sk.label, color: sk.color, dash: sk.dash, width: sk.width, points: curveData[sk.key], showPoints: sk.key === 'target' })),
    xLabel: 'treatment budget (fraction of cohort)',
    yLabel: objective === 'net_value' ? 'true net value' : 'true incremental outcomes',
    markers: [{ x: budget, color: pal.accent }],
  });
}

function initPolicy() {
  $$('#policy input').forEach((inp) => inp.addEventListener('input', renderPolicy));
  onRerender(renderPolicy);
  renderPolicy();
}

// ---------------------------------------------------------------------------
// 5. Evaluation dashboard (genuine evidence)
// ---------------------------------------------------------------------------
function renderEvaluation() {
  const pal = palette();
  const P = EVIDENCE.primary;

  // primary interval
  const pr = P.paired_tuned_minus_point;
  barsWithIntervals($('#primaryInterval'), {
    items: [{ label: 'Tuned − point', value: pr.mean, lower: pr.lower, upper: pr.upper, color: pal.penalized }],
    valueLabel: 'true outcomes per 1,000 eligible rows',
    benchmark: -1,
  });
  $('#primaryVerdict').innerHTML =
    `Interval [${fmt(pr.lower, 3)}, ${fmt(pr.upper, 3)}] lies entirely below zero: a mean loss is supported. ` +
    `It straddles the practical benchmark of −1, so the result is <strong>${P.practical_result}</strong> relative to that threshold. ` +
    `Validation chose a positive penalty in 70 of 100 replicates.`;

  // primary policies: mean value with p10 as lower whisker
  barsWithIntervals($('#primaryPolicies'), {
    items: P.policies.map((pol) => ({
      label: pol.label,
      value: pol.mean_value_per_1000,
      lower: pol.p10_per_1000,
      upper: pol.mean_value_per_1000,
      color: pol.key === 'oracle' ? pal.oracle : pol.key === 'point' ? pal.treated : pol.key === 'penalized' ? pal.penalized : pal.lower,
    })),
    valueLabel: 'mean true outcomes / 1,000 (whisker = 10th pct lower tail)',
    zeroRef: true,
  });

  renderAblation();

  // coverage study
  const cov = EVIDENCE.coverage_study.rows;
  const covPoints = [];
  for (const r of cov) {
    const tag = `${r.scenario} (n=${r.train_rows})`;
    covPoints.push({ label: `${tag} · bootstrap`, coverage: r.bootstrap_cov, width: r.bootstrap_w, color: pal.treated });
    covPoints.push({ label: `${tag} · subsample`, coverage: r.subsample_cov, width: r.subsample_w, color: pal.penalized });
    covPoints.push({ label: `${tag} · forest`, coverage: r.forest_cov, width: r.forest_w, color: pal.lower });
  }
  coverageScatter($('#coverageChart'), { points: covPoints, target: 0.95 });

  // high benefit segment
  const seg = EVIDENCE.high_benefit_segment;
  barsWithIntervals($('#segmentChart'), {
    items: [
      { label: `Oracle (of ${seg.test_rows})`, value: seg.selected.oracle, color: pal.oracle },
      { label: 'Point uplift', value: seg.selected.point, color: pal.treated },
      { label: 'Tuned spread', value: seg.selected.penalized, color: pal.penalized },
      { label: 'Lower quantile', value: seg.selected.lower_quantile, color: pal.lower },
    ],
    valueLabel: 'segment rows selected (summed over 8 replicates)',
    zeroRef: false,
  });

  // public table
  const tb = $('#publicTable tbody');
  tb.innerHTML = EVIDENCE.public.rows.map((r) => {
    const cls = (v) => v > 1e-7 ? 'pos' : v < -1e-7 ? 'neg' : '';
    const caveat = r.caveat ? ` <span class="muted" title="${r.caveat}">⚠</span>` : '';
    return `<tr>
      <td>${r.dataset}</td>
      <td>${r.outcome}${caveat}</td>
      <td class="muted small">${r.scope === 'verified_full_release' ? 'verified release' : 'preview'}</td>
      <td class="num">${r.test_rows}</td>
      <td class="num ${cls(r.point_vs_none_dr)}">${fmt(r.point_vs_none_dr, 4)}</td>
      <td class="num ${cls(r.tuned_vs_none_dr)}">${fmt(r.tuned_vs_none_dr, 4)}</td>
      <td class="num ${cls(r.tuned_minus_point_dr)}">${fmt(r.tuned_minus_point_dr, 4)}</td>
    </tr>`;
  }).join('');
}

function renderAblation() {
  const pal = palette();
  const sortBy = $('#abSort').value;
  let cases = EVIDENCE.ablation.cases.slice();
  if (sortBy === 'value') cases.sort((a, b) => a.paired_per_1000 - b.paired_per_1000);
  else cases.sort((a, b) => a.case.localeCompare(b.case));
  barsWithIntervals($('#ablationChart'), {
    items: cases.map((c) => ({
      label: c.case.replace(/_/g, ' '),
      value: c.paired_per_1000,
      lower: c.lower_per_1000,
      upper: c.upper_per_1000,
      color: c.upper_per_1000 < 0 ? pal.penalized : (c.lower_per_1000 > 0 ? pal.lower : pal.control),
    })),
    valueLabel: 'tuned − point, true outcomes / 1,000 (95% CI)',
    benchmark: -1,
  });
}

function initEvaluation() {
  onRerender(renderEvaluation);
  $('#abSort').addEventListener('change', renderAblation);
  renderEvaluation();
}

// ---------------------------------------------------------------------------
// Validation panel
// ---------------------------------------------------------------------------
function initValidation() {
  $('#runValidation').addEventListener('click', async () => {
    const out = $('#validationResults');
    out.innerHTML = '<p class="muted small">Running…</p>';
    try {
      const { checks, passed, total } = await runValidation();
      const ok = passed === total;
      out.innerHTML =
        `<div class="validation-summary ${ok ? 'ok' : 'bad'}">${passed} / ${total} checks passed</div>` +
        checks.map((c) =>
          `<div class="vcheck ${c.ok ? 'ok' : 'bad'}"><span class="status">${c.ok ? '✓' : '✗'}</span>` +
          `<span class="name">${c.name}</span><span class="detail">${c.detail}</span></div>`).join('');
    } catch (e) {
      out.innerHTML = `<p class="muted small">Validation could not run (fixtures must be served over HTTP, not file://). ${e}</p>`;
    }
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  initTheme();
  try {
    const [evidenceRes, diagnosticRes] = await Promise.all([
      fetch('./data/evidence.json'),
      fetch('./data/diagnostic.json'),
    ]);
    if (!evidenceRes.ok || !diagnosticRes.ok) throw new Error('Bundled evidence request failed');
    [EVIDENCE, DIAGNOSTIC] = await Promise.all([evidenceRes.json(), diagnosticRes.json()]);
  } catch (e) {
    document.querySelector('#heroHeadline').innerHTML =
      '<p class="note warn">Evidence files could not load. Serve this directory over HTTP (see README).</p>';
  }
  if (EVIDENCE) {
    renderHero();
    initEvaluation();
  }
  initPlayground();
  initGraph();
  if (DIAGNOSTIC) initEffects();
  else $('#effects .section-intro').insertAdjacentHTML('afterend', '<p class="note warn">The exported prediction bundle could not load.</p>');
  initPolicy();
  initValidation();
}

boot();
