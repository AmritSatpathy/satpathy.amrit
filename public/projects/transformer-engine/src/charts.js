// Minimal dependency-free SVG charting: line, bar, scatter with Pareto overlay.
// Renders into a container element. Theme-aware via CSS currentColor variables.

const NS = "http://www.w3.org/2000/svg";
const PALETTE = ["#38bdf8", "#2dd4bf", "#fbbf24", "#fb7185", "#a78bfa", "#34d399", "#f472b6", "#60a5fa"];

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

function niceDomain(min, max) {
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.08;
  return [min - pad, max + pad];
}

function makeSvg(container, w, h) {
  container.innerHTML = "";
  const svg = el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img" }, container);
  return svg;
}

function axes(svg, dims, xDomain, yDomain, xLabel, yLabel, { xFormat, yFormat } = {}) {
  const { w, h, m } = dims;
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const sx = (x) => m.l + ((x - x0) / (x1 - x0 || 1)) * (w - m.l - m.r);
  const sy = (y) => h - m.b - ((y - y0) / (y1 - y0 || 1)) * (h - m.t - m.b);
  const g = el("g", { class: "axis" }, svg);
  const ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const yv = y0 + (i / ticks) * (y1 - y0);
    const yp = sy(yv);
    el("line", { class: "gridline", x1: m.l, x2: w - m.r, y1: yp, y2: yp }, g);
    const t = el("text", { x: m.l - 6, y: yp + 3, "text-anchor": "end" }, g);
    t.textContent = yFormat ? yFormat(yv) : yv.toFixed(2);
  }
  for (let i = 0; i <= ticks; i++) {
    const xv = x0 + (i / ticks) * (x1 - x0);
    const xp = sx(xv);
    const t = el("text", { x: xp, y: h - m.b + 14, "text-anchor": "middle" }, g);
    t.textContent = xFormat ? xFormat(xv) : xv.toFixed(0);
  }
  el("line", { x1: m.l, y1: m.t, x2: m.l, y2: h - m.b }, g);
  el("line", { x1: m.l, y1: h - m.b, x2: w - m.r, y2: h - m.b }, g);
  if (xLabel) { const t = el("text", { x: (m.l + w - m.r) / 2, y: h - 2, "text-anchor": "middle" }, g); t.textContent = xLabel; }
  if (yLabel) { const t = el("text", { x: 10, y: (m.t + h - m.b) / 2, "text-anchor": "middle", transform: `rotate(-90 10 ${(m.t + h - m.b) / 2})` }, g); t.textContent = yLabel; }
  return { sx, sy };
}

export function lineChart(container, series, opts = {}) {
  const w = 440, h = 260, m = { t: 14, r: 16, b: 34, l: 48 };
  const dims = { w, h, m };
  const svg = makeSvg(container, w, h);
  const allX = [], allY = [];
  for (const s of series) for (const p of s.points) { allX.push(p.x); allY.push(p.y); }
  if (!allX.length) { emptyNote(container); return; }
  const xDomain = opts.xDomain || [Math.min(...allX), Math.max(...allX)];
  const yDomain = opts.yDomain || niceDomain(Math.min(...allY), Math.max(...allY));
  const { sx, sy } = axes(svg, dims, xDomain, yDomain, opts.xLabel, opts.yLabel, opts);

  series.forEach((s, idx) => {
    const color = s.color || PALETTE[idx % PALETTE.length];
    const pts = s.points.filter((p) => p.y != null && Number.isFinite(p.y));
    if (pts.length > 1) {
      const d = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`).join(" ");
      el("path", { class: "series", d, stroke: color, "stroke-dasharray": s.dash || "" }, svg);
    }
    if (opts.dots || pts.length === 1) {
      for (const p of pts) {
        const c = el("circle", { class: "dot", cx: sx(p.x), cy: sy(p.y), r: 3, fill: color }, svg);
        attachTip(c, s.label ? `${s.label}\n` : "", p, opts);
      }
    }
  });
  if (opts.markers) {
    for (const mk of opts.markers) {
      el("line", { x1: sx(mk.x), x2: sx(mk.x), y1: m.t, y2: h - m.b, stroke: "var(--rose)", "stroke-dasharray": "3 3", "stroke-width": 1 }, svg);
    }
  }
  legend(container, series);
}

export function barChart(container, bars, opts = {}) {
  const w = 440, h = 300, m = { t: 14, r: 16, b: 96, l: 52 };
  const dims = { w, h, m };
  const svg = makeSvg(container, w, h);
  if (!bars.length) { emptyNote(container); return; }
  const vals = bars.map((b) => b.value);
  let y0 = Math.min(0, ...vals), y1 = Math.max(0, ...vals);
  [y0, y1] = niceDomain(y0, y1);
  if (opts.zeroBase) { y0 = Math.min(0, y0); }
  const bw = (w - m.l - m.r) / bars.length;
  const sy = (y) => h - m.b - ((y - y0) / (y1 - y0 || 1)) * (h - m.t - m.b);
  const g = el("g", { class: "axis" }, svg);
  const ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const yv = y0 + (i / ticks) * (y1 - y0);
    const yp = sy(yv);
    el("line", { class: "gridline", x1: m.l, x2: w - m.r, y1: yp, y2: yp }, g);
    const t = el("text", { x: m.l - 6, y: yp + 3, "text-anchor": "end" }, g);
    t.textContent = opts.yFormat ? opts.yFormat(yv) : yv.toFixed(2);
  }
  el("line", { x1: m.l, y1: sy(0), x2: w - m.r, y2: sy(0) }, g);
  bars.forEach((b, i) => {
    const x = m.l + i * bw + bw * 0.15;
    const width = bw * 0.7;
    const yTop = sy(Math.max(0, b.value));
    const yBottom = sy(Math.min(0, b.value));
    const color = b.color || (b.value < 0 ? "var(--measured)" : (b.value > 0 ? "var(--rose)" : "var(--text-faint)"));
    const rect = el("rect", { class: "bar", x, y: yTop, width, height: Math.max(1, yBottom - yTop), fill: color, rx: 2 }, svg);
    attachTip(rect, b.label, { x: b.label, y: b.value }, { yFormat: opts.tipFormat || opts.yFormat });
    const t = el("text", { x: x + width / 2, y: h - m.b + 12, "text-anchor": "end", transform: `rotate(-40 ${x + width / 2} ${h - m.b + 12})` }, svg);
    t.textContent = b.label;
  });
}

export function scatterChart(container, points, opts = {}) {
  const w = 440, h = 280, m = { t: 14, r: 16, b: 40, l: 54 };
  const dims = { w, h, m };
  const svg = makeSvg(container, w, h);
  if (!points.length) { emptyNote(container); return; }
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const xDomain = niceDomain(Math.min(...xs), Math.max(...xs));
  const yDomain = niceDomain(Math.min(...ys), Math.max(...ys));
  const { sx, sy } = axes(svg, dims, xDomain, yDomain, opts.xLabel, opts.yLabel, opts);
  if (opts.frontier && opts.frontier.length) {
    const fpts = opts.frontier
      .map((name) => points.find((p) => p.id === name))
      .filter(Boolean)
      .sort((a, b) => a.x - b.x);
    if (fpts.length > 1) {
      const d = fpts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`).join(" ");
      el("path", { d, stroke: "var(--amber)", "stroke-width": 1.4, "stroke-dasharray": "4 3", fill: "none" }, svg);
    }
  }
  for (const p of points) {
    const onFrontier = opts.frontier && opts.frontier.includes(p.id);
    const selected = p.id === opts.selected;
    const c = el("circle", {
      class: "pt", cx: sx(p.x), cy: sy(p.y), r: selected ? 6 : 4.5,
      fill: selected ? "var(--accent)" : (onFrontier ? "var(--amber)" : "var(--teal)"),
      stroke: "var(--panel)", "stroke-width": 1.2,
    }, svg);
    attachTip(c, p.label, p, opts);
    if (selected || onFrontier) {
      const t = el("text", { x: sx(p.x) + 7, y: sy(p.y) - 6, "text-anchor": "start" }, svg);
      t.textContent = p.label;
    }
  }
}

function legend(container, series) {
  const named = series.filter((s) => s.label);
  if (named.length < 2) return;
  const wrap = document.createElement("div");
  wrap.className = "chart-legend";
  named.forEach((s, i) => {
    const span = document.createElement("span");
    const sw = document.createElement("i");
    sw.style.background = s.color || PALETTE[i % PALETTE.length];
    span.appendChild(sw);
    span.appendChild(document.createTextNode(s.label));
    wrap.appendChild(span);
  });
  container.appendChild(wrap);
}

function emptyNote(container) {
  const p = document.createElement("p");
  p.className = "muted";
  p.style.padding = "20px";
  p.textContent = "No measured series available for this selection.";
  container.appendChild(p);
}

// ---- Tooltip ----
const tip = () => document.getElementById("tooltip");
function attachTip(node, title, p, opts = {}) {
  node.addEventListener("mousemove", (e) => {
    const t = tip();
    const xf = opts.xFormat ? opts.xFormat(p.x) : p.x;
    const yf = opts.yFormat ? opts.yFormat(p.y) : (typeof p.y === "number" ? p.y.toFixed(4) : p.y);
    t.innerHTML = `<div class="tt-title">${title || ""}</div><div class="vmono">x: ${xf}</div><div class="vmono">y: ${yf}</div>`;
    t.hidden = false;
    const pad = 14;
    t.style.left = Math.min(e.clientX + pad, window.innerWidth - 300) + "px";
    t.style.top = (e.clientY + pad) + "px";
  });
  node.addEventListener("mouseleave", () => { tip().hidden = true; });
}

export { PALETTE };
