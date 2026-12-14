// charts.js — minimal dependency-free SVG charting utilities.
// Everything renders as inline SVG so the showcase needs no CDN or build step.
// Charts read CSS custom properties for theming (light/dark) at draw time.

const SVGNS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function palette() {
  return {
    axis: cssVar('--axis', '#8894a8'),
    grid: cssVar('--grid', '#e2e8f0'),
    text: cssVar('--text', '#1a2234'),
    muted: cssVar('--muted', '#5a6678'),
    accent: cssVar('--accent', '#3b6ef0'),
    control: cssVar('--series-control', '#e8873a'),
    treated: cssVar('--series-treated', '#3b6ef0'),
    point: cssVar('--series-point', '#3b6ef0'),
    penalized: cssVar('--series-penalized', '#d24b7a'),
    lower: cssVar('--series-lower', '#2aa58a'),
    oracle: cssVar('--series-oracle', '#7a6ff0'),
    band: cssVar('--band', 'rgba(59,110,240,0.15)'),
  };
}

// Shared tooltip singleton.
let tipEl = null;
function tooltip() {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'chart-tooltip';
    tipEl.setAttribute('role', 'status');
    document.body.appendChild(tipEl);
  }
  return tipEl;
}
export function showTip(html, x, y) {
  const t = tooltip();
  t.innerHTML = html;
  t.style.display = 'block';
  const pad = 14;
  const w = t.offsetWidth;
  let left = x + pad;
  if (left + w > window.innerWidth - 8) left = x - w - pad;
  t.style.left = `${left}px`;
  t.style.top = `${y + pad}px`;
}
export function hideTip() {
  if (tipEl) tipEl.style.display = 'none';
}

function baseSvg(container, width, height, title) {
  container.innerHTML = '';
  const svg = el('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': title || 'chart',
    preserveAspectRatio: 'xMidYMid meet',
  }, container);
  return svg;
}

function linScale(dMin, dMax, rMin, rMax) {
  const d = dMax - dMin || 1;
  return (v) => rMin + ((v - dMin) / d) * (rMax - rMin);
}

function niceTicks(min, max, count = 5) {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  let step;
  if (norm < 1.5) step = 1;
  else if (norm < 3) step = 2;
  else if (norm < 7) step = 5;
  else step = 10;
  step *= mag;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    ticks.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  }
  return ticks;
}

function fmt(v, d = 3) {
  if (!isFinite(v)) return '–';
  if (v !== 0 && Math.abs(v) < 1e-3) return v.toExponential(2);
  return v.toFixed(d).replace(/\.?0+$/, (m) => (m.includes('.') ? '' : m));
}

// --- Scatter of (x, y) colored by a binary group, with a reference overlay ---
export function scatter(container, {
  points, xLabel, yLabel, title, lines = [], colorBy = 'treatment',
  xDomain, yDomain, maxDraw = 1200, legend = [],
}) {
  const p = palette();
  const W = 640, H = 380;
  const m = { t: 18, r: 16, b: 46, l: 54 };
  const svg = baseSvg(container, W, H, title);

  const xs = points.map((d) => d.x);
  const ys = points.map((d) => d.y);
  const xd = xDomain || [Math.min(...xs), Math.max(...xs)];
  const yd = yDomain || [Math.min(...ys), Math.max(...ys)];
  const sx = linScale(xd[0], xd[1], m.l, W - m.r);
  const sy = linScale(yd[0], yd[1], H - m.b, m.t);

  // grid + axes
  for (const tx of niceTicks(xd[0], xd[1])) {
    const X = sx(tx);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.grid, 'stroke-width': 1 }, svg);
    el('text', { x: X, y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(tx, 2);
  }
  for (const ty of niceTicks(yd[0], yd[1])) {
    const Y = sy(ty);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.grid, 'stroke-width': 1 }, svg);
    el('text', { x: m.l - 8, y: Y + 4, 'text-anchor': 'end', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(ty, 2);
  }
  el('line', { x1: m.l, y1: m.t, x2: m.l, y2: H - m.b, stroke: p.axis }, svg);
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: p.axis }, svg);

  // subsample for perf
  const step = Math.max(1, Math.ceil(points.length / maxDraw));
  const g = el('g', {}, svg);
  for (let i = 0; i < points.length; i += step) {
    const d = points[i];
    const color = colorBy === 'treatment' ? (d.t ? p.treated : p.control) : p.accent;
    const c = el('circle', {
      cx: sx(d.x), cy: sy(d.y), r: 2.6, fill: color, 'fill-opacity': 0.5,
    }, g);
    c.addEventListener('mouseenter', (ev) => {
      showTip(
        `${xLabel}: <b>${fmt(d.x, 3)}</b><br>${yLabel}: <b>${fmt(d.y, 3)}</b>` +
        (colorBy === 'treatment' ? `<br>arm: <b>${d.t ? 'treated' : 'control'}</b>` : '') +
        (d.extra || ''),
        ev.clientX, ev.clientY
      );
    });
    c.addEventListener('mouseleave', hideTip);
  }

  // overlay lines (e.g. arm regression means)
  for (const ln of lines) {
    const pts = ln.points.map((pt) => `${sx(pt.x)},${sy(pt.y)}`).join(' ');
    el('polyline', { points: pts, fill: 'none', stroke: ln.color, 'stroke-width': ln.width || 2.5, 'stroke-dasharray': ln.dash || null }, svg);
  }

  // axis labels
  el('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = xLabel;
  const yl = el('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', fill: p.text, 'font-size': 12, transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg);
  yl.textContent = yLabel;

  drawLegend(svg, legend, W - m.r, m.t, p);
  return svg;
}

function drawLegend(svg, legend, right, top, p) {
  if (!legend.length) return;
  const g = el('g', {}, svg);
  let y = top + 4;
  const widths = legend.map((l) => l.label.length * 6.2 + 22);
  const boxW = Math.max(...widths) + 10;
  const x = right - boxW;
  el('rect', { x, y: y - 2, width: boxW, height: legend.length * 18 + 6, rx: 6, fill: cssVar('--panel', '#fff'), 'fill-opacity': 0.82, stroke: p.grid }, g);
  for (const l of legend) {
    el('rect', { x: x + 8, y: y + 4, width: 12, height: 12, rx: 2, fill: l.color }, g);
    el('text', { x: x + 26, y: y + 14, fill: p.text, 'font-size': 11 }, g).textContent = l.label;
    y += 18;
  }
}

// --- Horizontal bars with optional 95% interval whiskers --------------------
export function barsWithIntervals(container, {
  items, title, valueLabel, zeroRef = true, benchmark = null,
}) {
  const p = palette();
  const rowH = 34;
  const W = 640, H = Math.max(140, items.length * rowH + 60);
  const m = { t: 24, r: 20, b: 34, l: 180 };
  const svg = baseSvg(container, W, H, title);

  const allVals = [];
  for (const it of items) {
    allVals.push(it.value);
    if (it.lower !== undefined) allVals.push(it.lower);
    if (it.upper !== undefined) allVals.push(it.upper);
  }
  if (benchmark !== null) allVals.push(benchmark);
  let dMin = Math.min(0, ...allVals), dMax = Math.max(0, ...allVals);
  const padv = (dMax - dMin) * 0.08 || 1;
  dMin -= padv; dMax += padv;
  const sx = linScale(dMin, dMax, m.l, W - m.r);

  for (const tx of niceTicks(dMin, dMax)) {
    const X = sx(tx);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.grid }, svg);
    el('text', { x: X, y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(tx, 2);
  }
  if (zeroRef) {
    const X = sx(0);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.axis, 'stroke-width': 1.5 }, svg);
  }
  if (benchmark !== null) {
    const X = sx(benchmark);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.penalized, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
    el('text', { x: X, y: m.t - 8, 'text-anchor': 'middle', fill: p.penalized, 'font-size': 10 }, svg).textContent = `benchmark ${fmt(benchmark, 1)}`;
  }

  items.forEach((it, i) => {
    const y = m.t + i * rowH + rowH / 2;
    const x0 = sx(Math.min(0, it.value));
    const x1 = sx(Math.max(0, it.value));
    const color = it.color || p.accent;
    const bar = el('rect', { x: x0, y: y - 9, width: Math.max(1, x1 - x0), height: 18, rx: 3, fill: color, 'fill-opacity': 0.85 }, svg);
    if (it.lower !== undefined && it.upper !== undefined) {
      el('line', { x1: sx(it.lower), y1: y, x2: sx(it.upper), y2: y, stroke: p.text, 'stroke-width': 1.5 }, svg);
      el('line', { x1: sx(it.lower), y1: y - 5, x2: sx(it.lower), y2: y + 5, stroke: p.text, 'stroke-width': 1.5 }, svg);
      el('line', { x1: sx(it.upper), y1: y - 5, x2: sx(it.upper), y2: y + 5, stroke: p.text, 'stroke-width': 1.5 }, svg);
    }
    el('text', { x: m.l - 10, y: y + 4, 'text-anchor': 'end', fill: p.text, 'font-size': 12 }, svg).textContent = it.label;
    const interval = (it.lower !== undefined) ? ` [${fmt(it.lower, 2)}, ${fmt(it.upper, 2)}]` : '';
    bar.addEventListener('mouseenter', (ev) => showTip(`${it.label}<br>${valueLabel}: <b>${fmt(it.value, 3)}</b>${interval}`, ev.clientX, ev.clientY));
    bar.addEventListener('mouseleave', hideTip);
  });
  el('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = valueLabel;
  return svg;
}

// --- Multi-series line chart (e.g. uplift / value-vs-budget curves) ---------
export function lineChart(container, {
  series, xLabel, yLabel, title, xDomain, yDomain, markers = [], legend = true,
}) {
  const p = palette();
  const W = 640, H = 380;
  const m = { t: 18, r: 18, b: 46, l: 58 };
  const svg = baseSvg(container, W, H, title);

  const allX = [], allY = [];
  for (const s of series) for (const pt of s.points) { allX.push(pt.x); allY.push(pt.y); }
  const xd = xDomain || [Math.min(...allX), Math.max(...allX)];
  const yd = yDomain || [Math.min(0, ...allY), Math.max(...allY)];
  const sx = linScale(xd[0], xd[1], m.l, W - m.r);
  const sy = linScale(yd[0], yd[1], H - m.b, m.t);

  for (const tx of niceTicks(xd[0], xd[1])) {
    const X = sx(tx);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.grid }, svg);
    el('text', { x: X, y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(tx, 2);
  }
  for (const ty of niceTicks(yd[0], yd[1])) {
    const Y = sy(ty);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.grid }, svg);
    el('text', { x: m.l - 8, y: Y + 4, 'text-anchor': 'end', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(ty, 2);
  }
  el('line', { x1: m.l, y1: m.t, x2: m.l, y2: H - m.b, stroke: p.axis }, svg);
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: p.axis }, svg);

  for (const mk of markers) {
    if (mk.x !== undefined) {
      const X = sx(mk.x);
      el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: mk.color || p.muted, 'stroke-dasharray': '4 4' }, svg);
    }
    if (mk.y !== undefined) {
      const Y = sy(mk.y);
      el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: mk.color || p.muted, 'stroke-dasharray': '4 4' }, svg);
    }
  }

  for (const s of series) {
    const pts = s.points.map((pt) => `${sx(pt.x)},${sy(pt.y)}`).join(' ');
    el('polyline', { points: pts, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2.2, 'stroke-dasharray': s.dash || null }, svg);
    if (s.showPoints) {
      for (const pt of s.points) {
        const c = el('circle', { cx: sx(pt.x), cy: sy(pt.y), r: 3, fill: s.color }, svg);
        c.addEventListener('mouseenter', (ev) => showTip(`${s.label}<br>${xLabel}: <b>${fmt(pt.x, 3)}</b><br>${yLabel}: <b>${fmt(pt.y, 4)}</b>`, ev.clientX, ev.clientY));
        c.addEventListener('mouseleave', hideTip);
      }
    }
  }

  el('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = xLabel;
  el('text', { x: 16, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', fill: p.text, 'font-size': 12, transform: `rotate(-90 16 ${(m.t + H - m.b) / 2})` }, svg).textContent = yLabel;
  if (legend) drawLegend(svg, series.map((s) => ({ label: s.label, color: s.color })), W - m.r, m.t, p);
  return svg;
}

// --- Histogram (overlaid distributions by group) ---------------------------
export function histogram(container, {
  groups, bins = 30, xLabel, yLabel = 'density', title, xDomain,
}) {
  const p = palette();
  const W = 640, H = 340;
  const m = { t: 18, r: 18, b: 46, l: 54 };
  const svg = baseSvg(container, W, H, title);
  const all = groups.flatMap((g) => g.values);
  const xd = xDomain || [Math.min(...all), Math.max(...all)];
  const width = (xd[1] - xd[0]) / bins || 1;

  const hist = groups.map((g) => {
    const counts = new Array(bins).fill(0);
    for (const v of g.values) {
      let b = Math.floor((v - xd[0]) / width);
      if (b < 0) b = 0; if (b >= bins) b = bins - 1;
      counts[b]++;
    }
    const total = g.values.length || 1;
    const dens = counts.map((c) => c / total / width);
    return { ...g, dens };
  });
  const yMax = Math.max(...hist.flatMap((h) => h.dens)) * 1.1 || 1;
  const sx = linScale(xd[0], xd[1], m.l, W - m.r);
  const sy = linScale(0, yMax, H - m.b, m.t);

  for (const ty of niceTicks(0, yMax)) {
    const Y = sy(ty);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.grid }, svg);
    el('text', { x: m.l - 8, y: Y + 4, 'text-anchor': 'end', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(ty, 2);
  }
  for (const tx of niceTicks(xd[0], xd[1])) {
    el('text', { x: sx(tx), y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(tx, 2);
  }
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: p.axis }, svg);

  for (const h of hist) {
    for (let b = 0; b < bins; b++) {
      const x = sx(xd[0] + b * width);
      const bw = sx(xd[0] + (b + 1) * width) - x;
      const y = sy(h.dens[b]);
      el('rect', { x: x + 0.5, y, width: Math.max(0.5, bw - 1), height: (H - m.b) - y, fill: h.color, 'fill-opacity': 0.42 }, svg);
    }
  }
  el('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = xLabel;
  el('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', fill: p.text, 'font-size': 12, transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg).textContent = yLabel;
  drawLegend(svg, hist.map((h) => ({ label: h.label, color: h.color })), W - m.r, m.t, p);
  return svg;
}

// --- Scatter of coverage vs. width (labeled points) -------------------------
export function coverageScatter(container, { points, title, target }) {
  const p = palette();
  const W = 640, H = 380;
  const m = { t: 18, r: 18, b: 46, l: 56 };
  const svg = baseSvg(container, W, H, title);
  const xs = points.map((d) => d.width);
  const ys = points.map((d) => d.coverage);
  const xd = [0, Math.max(...xs) * 1.1];
  const yd = [Math.min(0.2, Math.min(...ys) - 0.05), 1];
  const sx = linScale(xd[0], xd[1], m.l, W - m.r);
  const sy = linScale(yd[0], yd[1], H - m.b, m.t);

  for (const ty of niceTicks(yd[0], yd[1])) {
    const Y = sy(ty);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.grid }, svg);
    el('text', { x: m.l - 8, y: Y + 4, 'text-anchor': 'end', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(ty, 2);
  }
  for (const tx of niceTicks(xd[0], xd[1])) {
    const X = sx(tx);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.grid }, svg);
    el('text', { x: X, y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(tx, 2);
  }
  if (target) {
    const Y = sy(target);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.penalized, 'stroke-dasharray': '5 4' }, svg);
    el('text', { x: W - m.r, y: Y - 5, 'text-anchor': 'end', fill: p.penalized, 'font-size': 10 }, svg).textContent = `nominal ${target}`;
  }
  el('line', { x1: m.l, y1: m.t, x2: m.l, y2: H - m.b, stroke: p.axis }, svg);
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: p.axis }, svg);

  for (const d of points) {
    const c = el('circle', { cx: sx(d.width), cy: sy(d.coverage), r: 6, fill: d.color, 'fill-opacity': 0.8, stroke: p.text, 'stroke-width': 0.5 }, svg);
    c.addEventListener('mouseenter', (ev) => showTip(`${d.label}<br>coverage: <b>${fmt(d.coverage, 3)}</b><br>width: <b>${fmt(d.width, 3)}</b>`, ev.clientX, ev.clientY));
    c.addEventListener('mouseleave', hideTip);
  }
  el('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = 'Mean interval width (outcome units)';
  el('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', fill: p.text, 'font-size': 12, transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg).textContent = 'Empirical coverage';
  return svg;
}

// --- Calibration plot with vertical confidence intervals --------------------
export function calibrationChart(container, { items, title }) {
  const p = palette();
  const W = 640, H = 380;
  const m = { t: 18, r: 18, b: 46, l: 58 };
  const svg = baseSvg(container, W, H, title || 'Calibration plot');
  const vals = items.flatMap((d) => [d.prediction, d.observed, d.lower, d.upper]);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const pad = (hi - lo) * 0.08 || 0.1;
  lo -= pad; hi += pad;
  const sx = linScale(lo, hi, m.l, W - m.r);
  const sy = linScale(lo, hi, H - m.b, m.t);

  for (const t of niceTicks(lo, hi)) {
    const X = sx(t), Y = sy(t);
    el('line', { x1: X, y1: m.t, x2: X, y2: H - m.b, stroke: p.grid }, svg);
    el('line', { x1: m.l, y1: Y, x2: W - m.r, y2: Y, stroke: p.grid }, svg);
    el('text', { x: X, y: H - m.b + 16, 'text-anchor': 'middle', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(t, 2);
    el('text', { x: m.l - 8, y: Y + 4, 'text-anchor': 'end', fill: p.muted, 'font-size': 11 }, svg).textContent = fmt(t, 2);
  }
  el('line', { x1: sx(lo), y1: sy(lo), x2: sx(hi), y2: sy(hi), stroke: p.axis, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
  el('line', { x1: m.l, y1: m.t, x2: m.l, y2: H - m.b, stroke: p.axis }, svg);
  el('line', { x1: m.l, y1: H - m.b, x2: W - m.r, y2: H - m.b, stroke: p.axis }, svg);

  for (const d of items) {
    const X = sx(d.prediction), yLo = sy(d.lower), yHi = sy(d.upper), Y = sy(d.observed);
    el('line', { x1: X, y1: yLo, x2: X, y2: yHi, stroke: p.treated, 'stroke-width': 2 }, svg);
    el('line', { x1: X - 5, y1: yLo, x2: X + 5, y2: yLo, stroke: p.treated, 'stroke-width': 2 }, svg);
    el('line', { x1: X - 5, y1: yHi, x2: X + 5, y2: yHi, stroke: p.treated, 'stroke-width': 2 }, svg);
    const c = el('circle', { cx: X, cy: Y, r: 5, fill: p.treated, stroke: p.text, 'stroke-width': 0.8 }, svg);
    c.addEventListener('mouseenter', (ev) => showTip(
      `bin n=${d.count}<br>mean prediction: <b>${fmt(d.prediction, 3)}</b><br>DR effect: <b>${fmt(d.observed, 3)}</b><br>95% interval: [${fmt(d.lower, 3)}, ${fmt(d.upper, 3)}]`,
      ev.clientX, ev.clientY
    ));
    c.addEventListener('mouseleave', hideTip);
  }
  el('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: p.text, 'font-size': 12 }, svg).textContent = 'Mean predicted CATE';
  el('text', { x: 15, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', fill: p.text, 'font-size': 12, transform: `rotate(-90 15 ${(m.t + H - m.b) / 2})` }, svg).textContent = 'Held-out DR group effect';
  return svg;
}

export { fmt };
