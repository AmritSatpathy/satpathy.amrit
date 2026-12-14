// Minimal dependency-free SVG charts. Accessible: each chart carries a role,
// aria-label, a <title>/<desc>, and a visually-hidden data table alternative.
// No external libraries, no canvas; everything is inline SVG so it scales and
// respects the current theme via CSS custom properties.

const SVG = "http://www.w3.org/2000/svg";
const PALETTE = [
  "var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)",
  "var(--c6)", "var(--c7)", "var(--c8)", "var(--c9)", "var(--c10)", "var(--c11)",
];

function el(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const c of children) node.appendChild(c);
  return node;
}

function fmt(v, digits = 0) {
  if (v === null || v === undefined || Number.isNaN(v)) return "n/a";
  return v.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

function hiddenTable(caption, columns, rows) {
  const table = document.createElement("table");
  table.className = "sr-only";
  const cap = document.createElement("caption");
  cap.textContent = caption;
  table.appendChild(cap);
  const thead = document.createElement("thead");
  const htr = document.createElement("tr");
  for (const c of columns) {
    const th = document.createElement("th");
    th.textContent = c;
    htr.appendChild(th);
  }
  thead.appendChild(htr);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  for (const r of rows) {
    const tr = document.createElement("tr");
    for (const cell of r) {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return table;
}

function tooltip() {
  let node = document.querySelector(".chart-tooltip");
  if (!node) {
    node = document.createElement("div");
    node.className = "chart-tooltip";
    node.setAttribute("role", "status");
    document.body.appendChild(node);
  }
  return node;
}

function bindTip(target, text) {
  const tip = tooltip();
  target.addEventListener("mouseenter", () => {
    tip.textContent = text;
    tip.style.opacity = "1";
  });
  target.addEventListener("mousemove", (e) => {
    tip.style.left = e.clientX + 12 + "px";
    tip.style.top = e.clientY + 12 + "px";
  });
  target.addEventListener("mouseleave", () => {
    tip.style.opacity = "0";
  });
  target.setAttribute("tabindex", "0");
  target.setAttribute("role", "img");
  target.setAttribute("aria-label", text);
}

// Horizontal grouped/ simple bar chart.
// data: [{label, value, color?, note?}], opts: {unit, title, max, digits, baseline}
export function barChart(container, data, opts = {}) {
  container.innerHTML = "";
  const digits = opts.digits ?? 0;
  const values = data.map((d) => d.value).filter((v) => v !== null && v !== undefined);
  const hasNeg = values.some((v) => v < 0);
  const max = opts.max ?? ((Math.max(0, ...values.map((v) => Math.abs(v))) * 1.05) || 1);
  const rowH = 26;
  const gap = 8;
  const labelW = opts.labelW ?? 150;
  const chartW = 460;
  const height = data.length * (rowH + gap) + 24;
  const width = labelW + chartW + 70;
  const zeroX = hasNeg ? labelW + chartW / 2 : labelW;
  const scale = hasNeg ? chartW / 2 / max : chartW / max;

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    role: "img",
    "aria-label": opts.title || "bar chart",
    preserveAspectRatio: "xMinYMin meet",
  });
  svg.appendChild(el("title", {}, [document.createTextNode(opts.title || "bar chart")]));

  if (hasNeg) {
    svg.appendChild(el("line", { x1: zeroX, y1: 10, x2: zeroX, y2: height - 14, stroke: "var(--grid)", "stroke-width": 1 }));
  }

  data.forEach((d, i) => {
    const y = 10 + i * (rowH + gap);
    const label = el("text", { x: labelW - 8, y: y + rowH / 2 + 4, "text-anchor": "end", class: "chart-label" });
    label.textContent = d.label;
    svg.appendChild(label);
    if (d.value === null || d.value === undefined) {
      const na = el("text", { x: zeroX + 6, y: y + rowH / 2 + 4, class: "chart-value" });
      na.textContent = "n/a";
      svg.appendChild(na);
      return;
    }
    const w = Math.abs(d.value) * scale;
    const x = d.value < 0 ? zeroX - w : zeroX;
    const rect = el("rect", {
      x, y, width: Math.max(1, w), height: rowH, rx: 3,
      fill: d.color || PALETTE[i % PALETTE.length], class: "chart-bar",
    });
    bindTip(rect, `${d.label}: ${fmt(d.value, digits)} ${opts.unit || ""}`.trim() + (d.note ? ` — ${d.note}` : ""));
    svg.appendChild(rect);
    const val = el("text", { x: d.value < 0 ? x - 6 : x + w + 6, y: y + rowH / 2 + 4, "text-anchor": d.value < 0 ? "end" : "start", class: "chart-value" });
    val.textContent = fmt(d.value, digits);
    svg.appendChild(val);
  });

  container.appendChild(svg);
  container.appendChild(hiddenTable(
    opts.title || "chart data",
    ["Series", `Value (${opts.unit || ""})`.trim()],
    data.map((d) => [d.label, fmt(d.value, digits)])
  ));
}

// Grouped bars: series across categories.
// categories: [str]; series: [{name, color, values:[num|null]}]
export function groupedBarChart(container, categories, series, opts = {}) {
  container.innerHTML = "";
  const digits = opts.digits ?? 0;
  const all = series.flatMap((s) => s.values).filter((v) => v !== null && v !== undefined);
  const max = opts.max ?? ((Math.max(...all, 0) * 1.1) || 1);
  const padL = 56, padR = 16, padT = 16, padB = 70;
  const plotW = Math.max(360, categories.length * (series.length * 18 + 26));
  const plotH = 240;
  const width = padL + plotW + padR;
  const height = padT + plotH + padB;
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", role: "img", "aria-label": opts.title || "grouped bars", preserveAspectRatio: "xMinYMin meet" });
  svg.appendChild(el("title", {}, [document.createTextNode(opts.title || "grouped bars")]));

  // gridlines + y axis
  const ticks = 4;
  for (let t = 0; t <= ticks; t++) {
    const v = (max * t) / ticks;
    const y = padT + plotH - (v / max) * plotH;
    svg.appendChild(el("line", { x1: padL, y1: y, x2: padL + plotW, y2: y, stroke: "var(--grid)", "stroke-width": 1 }));
    const lab = el("text", { x: padL - 8, y: y + 4, "text-anchor": "end", class: "chart-axis" });
    lab.textContent = fmt(v, digits);
    svg.appendChild(lab);
  }

  const groupW = plotW / categories.length;
  const barW = Math.min(18, (groupW - 12) / series.length);
  categories.forEach((cat, ci) => {
    const gx = padL + ci * groupW + 6;
    series.forEach((s, si) => {
      const v = s.values[ci];
      if (v === null || v === undefined) return;
      const h = (v / max) * plotH;
      const x = gx + si * barW;
      const y = padT + plotH - h;
      const rect = el("rect", { x, y, width: Math.max(1, barW - 2), height: Math.max(1, h), fill: s.color, rx: 2, class: "chart-bar" });
      bindTip(rect, `${cat} — ${s.name}: ${fmt(v, digits)} ${opts.unit || ""}`.trim());
      svg.appendChild(rect);
    });
    const catLabel = el("text", { x: gx + (series.length * barW) / 2, y: padT + plotH + 16, "text-anchor": "end", class: "chart-axis", transform: `rotate(-35 ${gx + (series.length * barW) / 2} ${padT + plotH + 16})` });
    catLabel.textContent = cat;
    svg.appendChild(catLabel);
  });

  container.appendChild(svg);
  const legend = document.createElement("div");
  legend.className = "chart-legend";
  for (const s of series) {
    const item = document.createElement("span");
    item.className = "legend-item";
    item.innerHTML = `<span class="legend-swatch" style="background:${s.color}"></span>${s.name}`;
    legend.appendChild(item);
  }
  container.appendChild(legend);
  container.appendChild(hiddenTable(
    opts.title || "chart data",
    ["Category", ...series.map((s) => s.name)],
    categories.map((c, ci) => [c, ...series.map((s) => fmt(s.values[ci], digits))])
  ));
}

// Point estimate with 95% interval (dot-and-whisker), one row per item.
// data: [{label, mean, lower, upper}]
export function intervalChart(container, data, opts = {}) {
  container.innerHTML = "";
  const digits = opts.digits ?? 1;
  const lows = data.map((d) => d.lower);
  const highs = data.map((d) => d.upper);
  const lo = Math.min(0, ...lows);
  const hi = Math.max(0, ...highs);
  const span = hi - lo || 1;
  const labelW = opts.labelW ?? 190;
  const chartW = 420;
  const rowH = 30;
  const width = labelW + chartW + 60;
  const height = data.length * rowH + 34;
  const x = (v) => labelW + ((v - lo) / span) * chartW;
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", role: "img", "aria-label": opts.title || "interval chart", preserveAspectRatio: "xMinYMin meet" });
  svg.appendChild(el("title", {}, [document.createTextNode(opts.title || "interval chart")]));

  // zero line
  svg.appendChild(el("line", { x1: x(0), y1: 6, x2: x(0), y2: height - 22, stroke: "var(--accent)", "stroke-dasharray": "4 3", "stroke-width": 1.5 }));
  const zlab = el("text", { x: x(0), y: height - 8, "text-anchor": "middle", class: "chart-axis" });
  zlab.textContent = "0";
  svg.appendChild(zlab);

  data.forEach((d, i) => {
    const y = 14 + i * rowH;
    const label = el("text", { x: labelW - 8, y: y + 4, "text-anchor": "end", class: "chart-label" });
    label.textContent = d.label;
    svg.appendChild(label);
    const color = d.upper < 0 ? "var(--neg)" : d.lower > 0 ? "var(--pos)" : "var(--muted-strong)";
    const line = el("line", { x1: x(d.lower), y1: y, x2: x(d.upper), y2: y, stroke: color, "stroke-width": 2.5, "stroke-linecap": "round" });
    svg.appendChild(line);
    for (const b of [d.lower, d.upper]) {
      svg.appendChild(el("line", { x1: x(b), y1: y - 5, x2: x(b), y2: y + 5, stroke: color, "stroke-width": 2 }));
    }
    const dot = el("circle", { cx: x(d.mean), cy: y, r: 5, fill: color, class: "chart-bar" });
    bindTip(dot, `${d.label}: ${fmt(d.mean, digits)} ${opts.unit || ""} [${fmt(d.lower, digits)}, ${fmt(d.upper, digits)}]`.trim());
    svg.appendChild(dot);
  });

  container.appendChild(svg);
  container.appendChild(hiddenTable(
    opts.title || "interval data",
    ["Series", "Mean", "Lower 95%", "Upper 95%"],
    data.map((d) => [d.label, fmt(d.mean, digits), fmt(d.lower, digits), fmt(d.upper, digits)])
  ));
}

// Scatter of two metrics, one point per policy, with labels.
// data: [{label, x, y, color}], opts {xLabel, yLabel, xUnit, yUnit}
export function scatterChart(container, data, opts = {}) {
  container.innerHTML = "";
  const pad = { l: 60, r: 20, t: 20, b: 48 };
  const plotW = 440, plotH = 300;
  const width = pad.l + plotW + pad.r;
  const height = pad.t + plotH + pad.b;
  const xs = data.map((d) => d.x);
  const ys = data.map((d) => d.y);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const xpad = (xMax - xMin) * 0.1 || 1;
  const ypad = (yMax - yMin) * 0.1 || 1;
  const sx = (v) => pad.l + ((v - (xMin - xpad)) / ((xMax + xpad) - (xMin - xpad))) * plotW;
  const sy = (v) => pad.t + plotH - ((v - (yMin - ypad)) / ((yMax + ypad) - (yMin - ypad))) * plotH;
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", role: "img", "aria-label": opts.title || "scatter", preserveAspectRatio: "xMinYMin meet" });
  svg.appendChild(el("title", {}, [document.createTextNode(opts.title || "scatter")]));

  for (let t = 0; t <= 4; t++) {
    const gy = pad.t + (plotH * t) / 4;
    svg.appendChild(el("line", { x1: pad.l, y1: gy, x2: pad.l + plotW, y2: gy, stroke: "var(--grid)" }));
    const yv = (yMax + ypad) - (((yMax + ypad) - (yMin - ypad)) * t) / 4;
    const lab = el("text", { x: pad.l - 8, y: gy + 4, "text-anchor": "end", class: "chart-axis" });
    lab.textContent = fmt(yv, opts.yDigits ?? 0);
    svg.appendChild(lab);
  }
  // axes labels
  const xl = el("text", { x: pad.l + plotW / 2, y: height - 8, "text-anchor": "middle", class: "chart-axis-title" });
  xl.textContent = opts.xLabel || "x";
  svg.appendChild(xl);
  const yl = el("text", { x: 16, y: pad.t + plotH / 2, "text-anchor": "middle", class: "chart-axis-title", transform: `rotate(-90 16 ${pad.t + plotH / 2})` });
  yl.textContent = opts.yLabel || "y";
  svg.appendChild(yl);

  data.forEach((d) => {
    const cx = sx(d.x), cy = sy(d.y);
    const dot = el("circle", { cx, cy, r: 6, fill: d.color, stroke: "var(--bg)", "stroke-width": 1.5, class: "chart-bar" });
    bindTip(dot, `${d.label}: ${opts.xLabel} ${fmt(d.x, opts.xDigits ?? 0)}, ${opts.yLabel} ${fmt(d.y, opts.yDigits ?? 0)}`);
    svg.appendChild(dot);
    const t = el("text", { x: cx + 8, y: cy - 8, class: "chart-point-label" });
    t.textContent = d.label;
    svg.appendChild(t);
  });

  container.appendChild(svg);
  container.appendChild(hiddenTable(
    opts.title || "scatter data",
    ["Series", opts.xLabel || "x", opts.yLabel || "y"],
    data.map((d) => [d.label, fmt(d.x, opts.xDigits ?? 0), fmt(d.y, opts.yDigits ?? 0)])
  ));
}

export { PALETTE };
