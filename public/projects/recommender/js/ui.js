// Small DOM + SVG chart helpers. No external dependencies.

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== null && v !== undefined && v !== false) {
      node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

const SVGNS = "http://www.w3.org/2000/svg";
export function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined && v !== false) node.setAttribute(k, String(v));
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function fmt(n, digits = 3) {
  if (n == null || Number.isNaN(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return Number(n).toFixed(digits);
}

export function pct(n, digits = 1) {
  if (n == null || Number.isNaN(n)) return "—";
  return (n * 100).toFixed(digits) + "%";
}

/**
 * Horizontal grouped bar chart. series = [{label, color, values:[{name,value}]}]
 * Draws a responsive SVG with a shared categorical y-axis.
 */
export function groupedBars(container, categories, series, opts = {}) {
  clear(container);
  const width = opts.width || container.clientWidth || 640;
  const rowH = opts.rowH || 26;
  const groupGap = 16;
  const pad = { l: opts.labelWidth || 150, r: 60, t: 10, b: 24 };
  const height = pad.t + pad.b + categories.length * (series.length * rowH + groupGap);
  const maxVal = opts.max ?? Math.max(
    ...series.flatMap((s) => s.values.map((v) => v.value || 0)),
    1e-9,
  );
  const plotW = width - pad.l - pad.r;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "chart",
    role: "img",
    "aria-label": opts.ariaLabel || "Grouped bar chart",
  });

  categories.forEach((cat, ci) => {
    const groupTop = pad.t + ci * (series.length * rowH + groupGap);
    svg.append(
      svgEl("text", {
        x: pad.l - 10,
        y: groupTop + (series.length * rowH) / 2,
        "text-anchor": "end",
        "dominant-baseline": "middle",
        class: "chart-label",
      }, cat),
    );
    series.forEach((s, si) => {
      const v = s.values[ci]?.value || 0;
      const y = groupTop + si * rowH + 3;
      const w = (v / maxVal) * plotW;
      svg.append(
        svgEl("rect", {
          x: pad.l,
          y,
          width: Math.max(0, w),
          height: rowH - 6,
          rx: 3,
          fill: s.color,
          class: "chart-bar",
        }),
      );
      svg.append(
        svgEl("text", {
          x: pad.l + Math.max(0, w) + 6,
          y: y + (rowH - 6) / 2,
          "dominant-baseline": "middle",
          class: "chart-value",
        }, opts.format ? opts.format(v) : fmt(v, 4)),
      );
    });
  });
  container.append(svg);
  return svg;
}

/**
 * Scatter plot with optional categorical coloring. points = [{x,y,c,label,r?}].
 * x,y expected in [-1,1]; mapped to the plot box.
 */
export function scatter(container, points, opts = {}) {
  clear(container);
  const width = opts.width || container.clientWidth || 640;
  const height = opts.height || 440;
  const pad = 24;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "chart scatter",
    role: "img",
    "aria-label": opts.ariaLabel || "Embedding scatter plot",
  });
  const sx = (x) => pad + ((x + 1) / 2) * (width - 2 * pad);
  const sy = (y) => height - pad - ((y + 1) / 2) * (height - 2 * pad);
  for (const p of points) {
    svg.append(
      svgEl("circle", {
        cx: sx(p.x),
        cy: sy(p.y),
        r: p.r || 3,
        fill: p.color || "var(--accent)",
        "fill-opacity": p.opacity ?? 0.7,
        class: p.cls || "scatter-dot",
        "data-id": p.id ?? "",
      }),
    );
  }
  container.append(svg);
  return { svg, sx, sy };
}

/** Quality vs latency frontier (2D scatter with labelled points and axes). */
export function frontier(container, points, opts = {}) {
  clear(container);
  const width = opts.width || container.clientWidth || 560;
  const height = opts.height || 360;
  const pad = { l: 56, r: 20, t: 20, b: 44 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMin = Math.min(...xs) * 0.9;
  const xMax = Math.max(...xs) * 1.1 || 1;
  const yMin = 0;
  const yMax = Math.max(...ys) * 1.15 || 1;
  const sx = (x) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * (width - pad.l - pad.r);
  const sy = (y) => height - pad.b - ((y - yMin) / (yMax - yMin || 1)) * (height - pad.t - pad.b);
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "chart frontier",
    role: "img",
    "aria-label": opts.ariaLabel || "Quality latency frontier",
  });
  // Axes
  svg.append(svgEl("line", { x1: pad.l, y1: height - pad.b, x2: width - pad.r, y2: height - pad.b, class: "axis" }));
  svg.append(svgEl("line", { x1: pad.l, y1: pad.t, x2: pad.l, y2: height - pad.b, class: "axis" }));
  svg.append(svgEl("text", { x: (width) / 2, y: height - 8, "text-anchor": "middle", class: "axis-title" }, opts.xLabel || "p95 latency (ms)"));
  svg.append(svgEl("text", { x: 14, y: height / 2, "text-anchor": "middle", class: "axis-title", transform: `rotate(-90 14 ${height / 2})` }, opts.yLabel || "NDCG@10"));
  for (const p of points) {
    svg.append(svgEl("circle", { cx: sx(p.x), cy: sy(p.y), r: 6, fill: p.color, class: "frontier-dot" }));
    svg.append(svgEl("text", { x: sx(p.x) + 9, y: sy(p.y) + 4, class: "chart-value" }, p.label));
  }
  container.append(svg);
}
