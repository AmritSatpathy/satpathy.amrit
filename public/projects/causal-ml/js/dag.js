// dag.js — interactive causal DAG built from the project's structural model.
// Nodes and edges reflect synthetic.py / docs/learning/synthetic-dgp.md:
//   r(X) = 0.8 x0 - 0.6 x1 + 0.4 (G-1)            [measured risk score]
//   observational T ~ Bernoulli(sigmoid(eta + gamma U)),  eta = c0 + obsConf * r(X)
//   outcome baseline b(X) = intercept + r(X) + 0.5 x0 x2 + 0.4 x2^2
//   continuous: Y = b(X) + gamma U + T * delta(X) + noise
//   delta(X) = effect_scale * h(X)  [the causal effect T -> Y]
// U is the hidden sign (unobserved confounder, active only when gamma>0).

const SVGNS = 'http://www.w3.org/2000/svg';

const NODES = [
  { id: 'X', label: 'X', sub: 'x0, x1, x2, G', x: 90, y: 90, kind: 'confounder',
    desc: 'Pretreatment covariates. They enter the measured risk score r(X), which affects both treatment assignment (in observational mode) and the outcome. This makes X a measured confounder — the backdoor path T ← X → Y must be blocked.' },
  { id: 'U', label: 'U', sub: 'hidden sign', x: 90, y: 250, kind: 'hidden',
    desc: 'Unobserved confounder (hidden sign ±1). Active only when hidden_confounding γ > 0. It shifts both assignment probability and the outcome, opening a backdoor path T ← U → Y that observed covariates cannot block.' },
  { id: 'T', label: 'T', sub: 'treatment', x: 330, y: 90, kind: 'treatment',
    desc: 'Binary assignment. Randomized mode: T ⟂ (X, U), so no backdoor path is open. Observational mode: logit(e) = c0 + observed_confounding · r(X) (+ γU), so X (and U) confound the T→Y effect.' },
  { id: 'Y', label: 'Y', sub: 'outcome', x: 560, y: 170, kind: 'outcome',
    desc: 'Observed outcome. Y depends on the baseline b(X), the hidden shift γU, and the causal increment T·δ(X). The target estimand is the CATE τ(x)=δ(x) = E[Y(1)−Y(0) | X=x].' },
  { id: 'e', label: 'e(X)', sub: 'propensity', x: 330, y: 260, kind: 'aux',
    desc: 'Propensity e(x)=P(T=1|X). Known constant 0.5 under randomization; a logistic function of r(X) under observational assignment. Overlap requires 0 < e(x) < 1 across the covariate support.' },
];

const EDGES = [
  { from: 'X', to: 'T', label: 'obs. only', backdoor: true, cls: 'confound' },
  { from: 'X', to: 'Y', label: 'b(X)', backdoor: true, cls: 'confound' },
  { from: 'U', to: 'T', label: 'γ>0', hidden: true, cls: 'hidden' },
  { from: 'U', to: 'Y', label: 'γU', hidden: true, cls: 'hidden' },
  { from: 'T', to: 'Y', label: 'τ(x) = δ(x)', causal: true, cls: 'causal' },
  { from: 'X', to: 'e', label: '', cls: 'aux' },
  { from: 'e', to: 'T', label: '', cls: 'aux' },
];

function node(id) { return NODES.find((n) => n.id === id); }

function el(name, attrs = {}, parent = null, text = null) {
  const n = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

export function renderDag(container, infoEl, { mode = 'observational', gamma = 0 } = {}) {
  container.innerHTML = '';
  const W = 660, H = 340;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': 'Causal DAG for the synthetic data-generating process' }, container);

  // arrowhead markers
  const defs = el('defs', {}, svg);
  for (const [mid, color] of [['arr-causal', 'var(--series-treated)'], ['arr-confound', 'var(--series-control)'], ['arr-hidden', 'var(--series-penalized)'], ['arr-aux', 'var(--muted)']]) {
    const mk = el('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }, mk);
  }

  const isRandom = mode === 'randomized';
  const hiddenActive = gamma > 0;

  // edges
  for (const e of EDGES) {
    const a = node(e.from), b = node(e.to);
    let active = true;
    let dim = false;
    if (e.from === 'X' && e.to === 'T') { active = !isRandom; }
    if (e.from === 'e' && e.to === 'T') { /* always drawn */ }
    if (e.hidden) { active = hiddenActive; dim = !hiddenActive; }

    const { x1, y1, x2, y2 } = trim(a, b);
    const color = e.cls === 'causal' ? 'var(--series-treated)'
      : e.cls === 'confound' ? 'var(--series-control)'
      : e.cls === 'hidden' ? 'var(--series-penalized)' : 'var(--muted)';
    const marker = e.cls === 'causal' ? 'arr-causal' : e.cls === 'confound' ? 'arr-confound' : e.cls === 'hidden' ? 'arr-hidden' : 'arr-aux';
    const line = el('line', {
      x1, y1, x2, y2,
      stroke: color,
      'stroke-width': e.causal ? 3 : 2,
      'stroke-dasharray': e.hidden ? '6 4' : null,
      'marker-end': `url(#${marker})`,
      opacity: dim ? 0.18 : (active ? 1 : 0.12),
      'data-edge': `${e.from}-${e.to}`,
    }, svg);
    line.style.transition = 'opacity .25s';
    if (e.label && active && !dim) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      el('text', { x: mx, y: my - 5, 'text-anchor': 'middle', 'font-size': 10, fill: color, 'paint-order': 'stroke', stroke: 'var(--panel)', 'stroke-width': 3 }, svg, e.label);
    }
  }

  // nodes
  for (const n of NODES) {
    const faded = (n.id === 'U' && !hiddenActive);
    const g = el('g', { 'data-node': n.id, tabindex: 0, role: 'button', 'aria-label': `${n.label}: ${n.sub}`, style: 'cursor:pointer;outline:none;' }, svg);
    const fill = n.kind === 'treatment' ? 'var(--series-treated)'
      : n.kind === 'outcome' ? 'var(--series-oracle)'
      : n.kind === 'hidden' ? 'var(--series-penalized)'
      : n.kind === 'confounder' ? 'var(--series-control)' : 'var(--muted)';
    const r = n.kind === 'aux' ? 24 : 30;
    el('circle', { cx: n.x, cy: n.y, r, fill, 'fill-opacity': faded ? 0.25 : 0.92, stroke: 'var(--panel)', 'stroke-width': 3 }, g);
    el('text', { x: n.x, y: n.y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#fff', 'fill-opacity': faded ? 0.5 : 1 }, g, n.label);
    el('text', { x: n.x, y: n.y + r + 13, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'var(--muted)' }, g, n.sub);

    const activate = () => showNode(infoEl, n, { isRandom, hiddenActive });
    g.addEventListener('mouseenter', () => highlight(svg, n.id, true));
    g.addEventListener('mouseleave', () => highlight(svg, n.id, false));
    g.addEventListener('click', activate);
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); activate(); } });
  }
  return svg;
}

function trim(a, b) {
  const ra = a.kind === 'aux' ? 24 : 30;
  const rb = b.kind === 'aux' ? 24 : 30;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  return { x1: a.x + ux * (ra + 3), y1: a.y + uy * (ra + 3), x2: b.x - ux * (rb + 6), y2: b.y - uy * (rb + 6) };
}

function highlight(svg, id, on) {
  svg.querySelectorAll('[data-edge]').forEach((ln) => {
    const [f, t] = ln.getAttribute('data-edge').split('-');
    if (f === id || t === id) ln.setAttribute('stroke-width', on ? '4' : (f === 'T' && t === 'Y' ? '3' : '2'));
  });
}

function showNode(infoEl, n, { isRandom, hiddenActive }) {
  let extra = '';
  if (n.id === 'T' && isRandom) extra = '<p class="note ok">Randomized mode is active: T is independent of X and U, so no backdoor path is open and the naive difference in means identifies the ATE.</p>';
  if (n.id === 'T' && !isRandom) extra = '<p class="note warn">Observational mode is active: r(X) drives assignment, opening the backdoor path T ← X → Y. You must adjust for X.</p>';
  if (n.id === 'U') extra = hiddenActive
    ? '<p class="note warn">Hidden confounding is ON (γ &gt; 0): the backdoor path T ← U → Y is open and cannot be closed by adjusting for observed X. No observational estimator is unbiased here; the simulator keeps τ(x) for evaluation only.</p>'
    : '<p class="note ok">Hidden confounding is OFF (γ = 0): U does not affect T or Y, so observed covariates suffice for the backdoor criterion.</p>';
  infoEl.innerHTML = `<h4>${n.label} — ${n.sub}</h4><p>${n.desc}</p>${extra}`;
}

export const DAG_LEGEND = [
  { label: 'Causal effect T → Y (the target τ)', color: 'var(--series-treated)' },
  { label: 'Measured confounding via X (backdoor)', color: 'var(--series-control)' },
  { label: 'Hidden confounding via U (unblockable)', color: 'var(--series-penalized)' },
];
