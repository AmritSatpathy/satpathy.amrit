/** Shared DOM helpers and formatters. No dependencies. */

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "dataset") for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function fmtMs(x) {
  if (x == null) return "—";
  if (x < 1) return `${x.toFixed(3)} ms`;
  if (x < 1000) return `${x.toFixed(1)} ms`;
  return `${(x / 1000).toFixed(2)} s`;
}

export function fmtNum(x, digits = 3) {
  if (x == null || Number.isNaN(x)) return "—";
  if (Number.isInteger(x)) return String(x);
  return x.toFixed(digits);
}

export function pct(x, digits = 1) {
  if (x == null) return "—";
  return `${(x * 100).toFixed(digits)}%`;
}

export function badge(text, cls) {
  return el("span", { class: `badge ${cls}`, text });
}

export function provenanceTag(p) {
  const cls = p === "actual" || p === "actual+reference" ? "actual" : p === "unavailable" ? "unavailable" : "synthetic";
  const label = p === "actual+reference" ? "ACTUAL + REF" : p.toUpperCase();
  return el("span", { class: `provenance-tag ${cls}`, text: label });
}

export function emptyState(title, detail) {
  return el("div", { class: "empty-state" }, [
    el("div", { class: "es-icon", text: "◍" }),
    el("h3", { text: title, style: "margin:10px 0 4px" }),
    el("p", { class: "muted", text: detail || "" }),
  ]);
}

export function loading(text = "Loading…") {
  return el("div", { class: "loading" }, [el("span", { class: "spinner" }), " " + text]);
}

export function callout(text, variant = "") {
  return el("div", { class: `callout ${variant}`, html: text });
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2400);
}

/** Highlight query terms in text (case-insensitive, token-ish). */
export function highlightTerms(text, terms) {
  if (!terms || !terms.length) return escapeHtml(text);
  const sorted = [...terms].filter(Boolean).sort((a, b) => b.length - a.length);
  const esc = sorted.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`\\b(${esc.join("|")})`, "giu");
  let out = "";
  let last = 0;
  let m;
  const safe = escapeHtml(text);
  // Re-run over escaped text so indices line up with what we emit.
  while ((m = re.exec(text)) !== null) {
    out += escapeHtml(text.slice(last, m.index));
    out += `<span class="hl">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  out += escapeHtml(text.slice(last));
  return out || safe;
}
