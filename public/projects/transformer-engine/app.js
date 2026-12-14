// Efficient Transformer Training Engine — showcase orchestrator.
// Vanilla ES modules, no build step. Loads bundled JSON (fixtures, experiment
// evidence, training curves) and wires the six interactive sections.

import * as M from "./src/model.js";
import * as A from "./src/attention.js";
import { lineChart, barChart, scatterChart } from "./src/charts.js";
import { REPORT_CARDS } from "./src/report.js";

const DATA = {};

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`failed to load ${path}: ${res.status}`);
  return res.json();
}

async function loadText(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`failed to load ${path}: ${res.status}`);
  return res.text();
}

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function elt(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of children) {
    if (c == null) continue;
    n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return n;
}

function fmtBytes(b) {
  if (b === 0) return "0 B";
  const u = ["B", "KiB", "MiB", "GiB", "TiB"];
  const i = Math.floor(Math.log2(b) / 10);
  const idx = Math.min(i, u.length - 1);
  return `${(b / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 2)} ${u[idx]}`;
}

function fmtFlops(f) {
  const u = [["P", 1e15], ["T", 1e12], ["G", 1e9], ["M", 1e6], ["K", 1e3]];
  for (const [s, v] of u) if (f >= v) return `${(f / v).toFixed(2)} ${s}FLOP`;
  return `${f} FLOP`;
}

// =====================================================================
// THEME
// =====================================================================
function initTheme() {
  const btn = $("#theme-toggle");
  const saved = localStorage.getItem("ette-theme");
  if (saved) document.documentElement.setAttribute("data-theme", saved);
  const sync = () => {
    const t = document.documentElement.getAttribute("data-theme");
    btn.setAttribute("aria-pressed", String(t === "light"));
    $(".theme-label", btn).textContent = t === "light" ? "Light" : "Dark";
  };
  btn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("ette-theme", next);
    sync();
    // Re-render theme-sensitive charts.
    renderDashboard();
    renderAblations();
  });
  sync();
}

// =====================================================================
// HERO STATS
// =====================================================================
function renderHero() {
  const man = DATA.manifest;
  const peak = DATA.experiments["peak-memory"];
  const stats = [
    { val: "4", lbl: "budget protocols" },
    { val: "2", lbl: "paired seeds" },
    { val: M.fmtInt(man.splits.train.tokens + man.splits.validation.tokens + man.splits.test.tokens), lbl: "TinyStories tokens" },
    { val: "78.24", lbl: "MiB peak (BF16, measured)" },
    { val: "9", lbl: "CUDA configs" },
  ];
  const wrap = $("#hero-stats");
  for (const s of stats) {
    wrap.appendChild(elt("div", { class: "hero-stat", role: "listitem" },
      elt("div", { class: "val" }, s.val),
      elt("div", { class: "lbl" }, s.lbl)));
  }
  $("#footer-prov").textContent =
    `Data provenance: TinyStories revision ${man.identity.config.revision.slice(0, 12)}… · tokenizer sha256 ${man.tokenizer_sha256.slice(0, 12)}… · torch ${DATA.fixtures.torch_version} · device RTX 3050 Ti Laptop GPU (${peak.environment.cuda_runtime}).`;
}

// =====================================================================
// 1. ARCHITECTURE EXPLORER
// =====================================================================
const archState = { config: "smoke", selected: "attn" };

function currentArchConfig() {
  return { ...M.REFERENCE_CONFIGS[archState.config] };
}

function renderArchControls() {
  const wrap = $("#arch-controls");
  wrap.innerHTML = "";
  const sel = elt("select", { "aria-label": "Reference configuration" });
  for (const [key, cfg] of Object.entries(M.REFERENCE_CONFIGS)) {
    sel.appendChild(elt("option", { value: key, ...(key === archState.config ? { selected: "" } : {}) }, cfg.label));
  }
  sel.addEventListener("change", () => { archState.config = sel.value; renderArchitecture(); });
  wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, "Reference configuration"), sel));

  const cfg = currentArchConfig();
  const summary = [
    ["Vocab", cfg.vocab_size], ["Context", cfg.context_length], ["d_model", cfg.d_model],
    ["Heads", `${cfg.num_heads} q / ${M.resolveKvHeads(cfg)} kv`], ["Layers", cfg.num_layers],
    ["FFN", `${cfg.ffn_dim} (${cfg.feedforward})`], ["Norm", cfg.normalization],
    ["Pos", cfg.position_encoding], ["Tied", cfg.tie_embeddings ? "yes" : "no"],
  ];
  const chips = elt("div", { class: "control-group" }, elt("label", {}, "Configuration"));
  const row = elt("div", { style: "display:flex;flex-wrap:wrap;gap:6px;" });
  for (const [k, v] of summary) {
    row.appendChild(elt("span", { class: "head-chip", style: "cursor:default;" }, `${k}: ${v}`));
  }
  chips.appendChild(row);
  wrap.appendChild(chips);
}

function renderArchDiagram() {
  const cfg = currentArchConfig();
  const stages = M.architectureStages(cfg);
  const diagram = $("#arch-diagram");
  diagram.innerHTML = "";
  for (const st of stages) {
    const btn = elt("button", {
      class: `arch-stage${st.repeat ? " repeat" : ""}`,
      role: "listitem",
      "aria-selected": String(st.id === archState.selected),
      type: "button",
      style: st.child ? "margin-left:16px;" : "",
      onclick: () => { archState.selected = st.id; renderArchInspector(); refreshArchSelection(); },
    });
    btn.appendChild(elt("div", { class: "stage-name" },
      elt("span", {}, st.name),
      st.params ? elt("span", { class: "stage-shape" }, `${M.fmtInt(st.params)} p`) : document.createTextNode("")));
    btn.appendChild(elt("div", { class: "stage-shape" }, st.shape));
    if (st.badge) btn.appendChild(elt("div", { class: "stage-badge" }, st.badge));
    diagram.appendChild(btn);
  }
}

function refreshArchSelection() {
  const stages = M.architectureStages(currentArchConfig());
  $$("#arch-diagram .arch-stage").forEach((b, i) => {
    b.setAttribute("aria-selected", String(stages[i].id === archState.selected));
  });
}

function renderArchInspector() {
  const cfg = currentArchConfig();
  const stages = M.architectureStages(cfg);
  const st = stages.find((s) => s.id === archState.selected) || stages[0];
  const insp = $("#arch-inspector");
  insp.innerHTML = "";
  insp.appendChild(elt("h3", {}, st.name, st.badge ? elt("span", { class: "stage-badge" }, st.badge) : null));
  insp.appendChild(elt("code", { class: "insp-shape" }, st.shape));
  const list = elt("ul", { class: "insp-list" });
  const items = [
    ["Parameters", st.params ? `${M.fmtInt(st.params)}` : "0", true],
    ["Operations", st.ops, false],
    ["Complexity", st.complexity, true],
  ];
  for (const [k, v, mono] of items) {
    list.appendChild(elt("li", {},
      elt("span", { class: "k" }, k),
      elt("span", { class: `v${mono ? " mono" : ""}` }, v)));
  }
  insp.appendChild(list);
  insp.appendChild(elt("p", { class: "insp-desc" }, st.desc));
}

function renderArchTotals() {
  const cfg = currentArchConfig();
  const c = M.parameterCount(cfg);
  const flops = M.estimatedTrainingFlops(cfg, 1, cfg.context_length, false);
  const wrap = $("#arch-totals");
  wrap.innerHTML = "";
  const cards = [
    ["Total parameters", M.fmtInt(c.total), M.attnLabel(cfg) + " · " + (cfg.tie_embeddings ? "tied" : "untied")],
    ["Per block", M.fmtInt(c.perBlock), `attn ${M.fmtInt(c.attentionPerBlock)} + ffn ${M.fmtInt(c.ffnPerBlock)}`],
    ["Embeddings", M.fmtInt(c.embeddings + c.positions), cfg.position_encoding === "learned" ? "token + position" : "token only (RoPE)"],
    ["Est. train FLOPs", fmtFlops(flops), `fwd+bwd · batch 1 · T=${cfg.context_length}`],
  ];
  for (const [lbl, val, sub] of cards) {
    wrap.appendChild(elt("div", { class: "total-card" },
      elt("div", { class: "val" }, val),
      elt("div", { class: "lbl" }, lbl),
      elt("div", { class: "muted" }, sub)));
  }
}

function renderArchitecture() {
  renderArchControls();
  renderArchDiagram();
  renderArchInspector();
  renderArchTotals();
}

// =====================================================================
// 2. ATTENTION PLAYGROUND
// =====================================================================
const attnState = {
  seqLen: 4, dModel: 8, numHeads: 2, numKvHeads: 2, causal: true, rope: false,
  selectedHead: 0, fixtureKey: "mha",
};

// Map playground state to a fixture key when it matches a known fixture.
function matchFixtureKey(s) {
  if (s.seqLen !== 4 || s.dModel !== 8) return null;
  if (!s.causal) return null;
  if (s.numHeads === 2 && s.numKvHeads === 2 && !s.rope) return "mha";
  if (s.numHeads === 2 && s.numKvHeads === 2 && s.rope) return "mha_rope";
  if (s.numHeads === 4 && s.numKvHeads === 2 && !s.rope) return "gqa";
  if (s.numHeads === 4 && s.numKvHeads === 1 && !s.rope) return "mqa";
  return null;
}

function renderAttnControls() {
  const wrap = $("#attn-controls");
  wrap.innerHTML = "";

  const addSelect = (label, options, value, onChange) => {
    const sel = elt("select");
    for (const [v, t] of options) sel.appendChild(elt("option", { value: v, ...(String(v) === String(value) ? { selected: "" } : {}) }, t));
    sel.addEventListener("change", () => onChange(sel.value));
    wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, label), sel));
    return sel;
  };

  const addRange = (label, min, max, step, value, onInput) => {
    const g = elt("div", { class: "control-group" });
    g.appendChild(elt("label", {}, label));
    const r = elt("div", { class: "range-row" });
    const input = elt("input", { type: "range", min, max, step, value });
    const out = elt("output", {}, String(value));
    input.addEventListener("input", () => { out.textContent = input.value; onInput(Number(input.value)); });
    r.appendChild(input); r.appendChild(out);
    g.appendChild(r);
    wrap.appendChild(g);
  };

  addRange("Sequence length (T)", 2, 8, 1, attnState.seqLen, (v) => { attnState.seqLen = v; refreshAttn(); });

  addSelect("Embedding dim (d_model)", [[4, "4"], [8, "8"], [16, "16"]], attnState.dModel, (v) => {
    attnState.dModel = Number(v);
    // keep divisibility
    if (attnState.dModel % attnState.numHeads !== 0) attnState.numHeads = 2;
    renderAttnControls(); refreshAttn();
  });

  const headOpts = [];
  for (const h of [1, 2, 4]) if (attnState.dModel % h === 0) headOpts.push([h, String(h)]);
  addSelect("Query heads", headOpts, attnState.numHeads, (v) => {
    attnState.numHeads = Number(v);
    if (attnState.numHeads % attnState.numKvHeads !== 0 || attnState.numKvHeads > attnState.numHeads) attnState.numKvHeads = attnState.numHeads;
    renderAttnControls(); refreshAttn();
  });

  const kvOpts = [];
  for (const k of [1, 2, 4]) if (k <= attnState.numHeads && attnState.numHeads % k === 0) kvOpts.push([k, String(k)]);
  addSelect("KV heads", kvOpts, attnState.numKvHeads, (v) => { attnState.numKvHeads = Number(v); refreshAttn(); });

  addSelect("Variant", [[0, "set by heads"]], 0, () => {});
  // Replace the dummy with a derived label.
  const variantSel = wrap.lastChild.querySelector("select");
  variantSel.innerHTML = "";
  const label = M.attnLabel({ num_heads: attnState.numHeads, num_kv_heads: attnState.numKvHeads });
  variantSel.appendChild(elt("option", {}, `${label} (${attnState.numHeads}q / ${attnState.numKvHeads}kv)`));
  variantSel.disabled = true;

  // Toggles
  const toggles = elt("div", { class: "control-group" }, elt("label", {}, "Options"));
  const tRow = elt("div", { class: "seg" });
  const mkToggle = (name, on, fn) => {
    const b = elt("button", { type: "button", "aria-pressed": String(on) }, name);
    b.addEventListener("click", () => { fn(!on); refreshAttn(); });
    return b;
  };
  tRow.appendChild(mkToggle("Causal mask", attnState.causal, (v) => (attnState.causal = v)));
  tRow.appendChild(mkToggle("RoPE", attnState.rope, (v) => (attnState.rope = v)));
  toggles.appendChild(tRow);
  wrap.appendChild(toggles);
}

function getAttnData() {
  const key = matchFixtureKey(attnState);
  const headDim = attnState.dModel / attnState.numHeads;
  if (key && DATA.fixtures.attention[key]) {
    const f = DATA.fixtures.attention[key];
    return {
      fromFixture: true, key,
      q: f.q, k: f.k, v: f.v,
      numHeads: f.config.num_heads, numKvHeads: f.config.num_kv_heads,
      headDim: f.config.head_dim, moduleOutput: f.module_output,
      fixture: f,
    };
  }
  // Synthesize deterministic tensors (clearly labelled not-a-fixture).
  const q = A.makeTensor(attnState.numHeads, attnState.seqLen, headDim, 13);
  const k = A.makeTensor(attnState.numKvHeads, attnState.seqLen, headDim, 29);
  const v = A.makeTensor(attnState.numKvHeads, attnState.seqLen, headDim, 47);
  return { fromFixture: false, q, k, v, numHeads: attnState.numHeads, numKvHeads: attnState.numKvHeads, headDim };
}

function matrix(container, data, { heat = false, prob = false, masked = null } = {}) {
  container.innerHTML = "";
  const rows = data.length, cols = data[0]?.length || 0;
  container.style.gridTemplateColumns = `repeat(${cols}, minmax(42px, 1fr))`;
  let min = Infinity, max = -Infinity;
  if (heat) for (const r of data) for (const x of r) if (Number.isFinite(x)) { min = Math.min(min, x); max = Math.max(max, x); }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const x = data[i][j];
      const isMasked = masked && masked[i][j] === null;
      const cell = elt("div", { class: `cell${heat ? "" : " num"}${isMasked ? " masked" : ""}` });
      if (isMasked) cell.textContent = "−∞";
      else if (x === null || !Number.isFinite(x)) cell.textContent = "−∞";
      else cell.textContent = prob ? x.toFixed(2) : x.toFixed(prob ? 2 : 3);
      if (heat && Number.isFinite(x) && !isMasked) {
        const t = prob ? x : (max > min ? (x - min) / (max - min) : 0.5);
        cell.style.background = prob ? probColor(t) : heatColor(t);
      }
      cell.title = `[${i},${j}] = ${x === null ? "−∞" : (Number.isFinite(x) ? x.toFixed(6) : "−∞")}`;
      container.appendChild(cell);
    }
  }
}

function heatColor(t) {
  // blue (low) → neutral → orange (high)
  const neg = [37, 99, 235], pos = [249, 115, 22];
  const r = Math.round(neg[0] + (pos[0] - neg[0]) * t);
  const g = Math.round(neg[1] + (pos[1] - neg[1]) * t);
  const b = Math.round(neg[2] + (pos[2] - neg[2]) * t);
  return `rgb(${r},${g},${b})`;
}
function probColor(t) {
  const a = Math.min(1, 0.12 + t * 0.9);
  return `rgba(45, 212, 191, ${a})`;
}

function renderHeadChips(numHeads, groupSize) {
  const row = $("#attn-head-row");
  row.innerHTML = "";
  row.appendChild(elt("span", { class: "muted", style: "margin-right:4px;" }, "Inspect head:"));
  for (let h = 0; h < numHeads; h++) {
    const kv = Math.floor(h / groupSize);
    const chip = elt("button", {
      class: "head-chip", type: "button",
      "aria-pressed": String(h === attnState.selectedHead),
      onclick: () => { attnState.selectedHead = h; refreshAttn(); },
    }, `h${h} → kv${kv}`);
    row.appendChild(chip);
  }
}

function refreshAttn() {
  const d = getAttnData();
  if (attnState.selectedHead >= d.numHeads) attnState.selectedHead = 0;
  const groupSize = d.numHeads / d.numKvHeads;
  renderHeadChips(d.numHeads, groupSize);

  const result = A.computeAttention({
    q: d.q, k: d.k, v: d.v,
    numHeads: d.numHeads, numKvHeads: d.numKvHeads, headDim: d.headDim,
    causal: attnState.causal,
    useRope: d.fromFixture ? d.fixture.config.position_encoding === "rope" : attnState.rope,
  });
  const h = result.heads[attnState.selectedHead];

  matrix($("#attn-q"), d.q[attnState.selectedHead]);
  matrix($("#attn-k"), d.k[h.kv]);
  matrix($("#attn-v"), d.v[h.kv]);
  matrix($("#attn-scores"), h.scores, { heat: true });
  matrix($("#attn-mask"), h.masked, { heat: true, masked: h.masked.map((r) => r.map((x) => (Number.isFinite(x) ? x : null))) });
  matrix($("#attn-weights"), h.weights, { heat: true, prob: true });
  matrix($("#attn-output"), h.output);

  renderAttnValidation(d, result);
}

function renderAttnValidation(d, result) {
  const banner = $("#attn-validation");
  if (!d.fromFixture) {
    banner.className = "validation-banner";
    banner.style.background = "var(--bg-elev)";
    banner.style.border = "1px solid var(--border-soft)";
    banner.style.color = "var(--text-dim)";
    banner.innerHTML = `<span>Synthetic deterministic tensors (no matching PyTorch fixture for this shape). The math follows <code>model/attention.py</code> exactly, but this configuration is not numerically validated against the reference.</span>`;
    return;
  }
  // Validate: reassemble our per-head outputs through out_proj? We instead check
  // the per-head reference trace against the fixture's recorded per-head values.
  const f = d.fixture;
  let worst = 0;
  for (let hh = 0; hh < f.heads.length; hh++) {
    worst = Math.max(worst, A.maxAbsDiff(result.heads[hh].scores, f.heads[hh].scores));
    worst = Math.max(worst, A.maxAbsDiff(result.heads[hh].weights, f.heads[hh].weights));
    worst = Math.max(worst, A.maxAbsDiff(result.heads[hh].output, f.heads[hh].output));
  }
  const pass = worst < 1e-9;
  banner.className = `validation-banner ${pass ? "pass" : "fail"}`;
  banner.style = "";
  banner.innerHTML = pass
    ? `<span>✓ Validated against PyTorch float64 fixture <code>${f.config.position_encoding === "rope" ? "mha_rope" : d.key}</code>. Max abs difference in scores / weights / output across all heads: <span class="vmono">${worst.toExponential(2)}</span> (&lt; 1e−9).</span>`
    : `<span>✗ Numerical mismatch vs fixture: max abs diff <span class="vmono">${worst.toExponential(2)}</span>.</span>`;
}

function renderVariantNotes() {
  const body = $("#attn-variant-notes .variant-body");
  const rows = DATA.fixtures.parameters.rows.filter((r) => /\/ learned$|\/ rope$/.test(r.name) && r.name.startsWith("M"));
  let tbl = `<p>Across MHA → GQA → MQA the query count and attention output are identical in shape; only the number of distinct KV heads changes, which shrinks the QKV projection. The repository reports these exact counts for the width-32 smoke decoder:</p>
  <table><thead><tr><th>Variant</th><th class="num">Params (tied)</th><th class="num">Params (RoPE)</th></tr></thead><tbody>`;
  const byVariant = {};
  for (const r of DATA.fixtures.parameters.rows) {
    const m = r.name.match(/^(MHA|GQA|MQA) \/ (learned|rope)$/);
    if (m) { byVariant[m[1]] = byVariant[m[1]] || {}; byVariant[m[1]][m[2]] = r.parameters_tied; }
  }
  for (const v of ["MHA", "GQA", "MQA"]) {
    tbl += `<tr><td>${v}</td><td class="num">${M.fmtInt(byVariant[v].learned)}</td><td class="num">${M.fmtInt(byVariant[v].rope)}</td></tr>`;
  }
  tbl += `</tbody></table>
  <p><b>RoPE</b> drops the ${M.REFERENCE_CONFIGS.smoke.context_length}×${M.REFERENCE_CONFIGS.smoke.d_model} = ${M.fmtInt(M.REFERENCE_CONFIGS.smoke.context_length * M.REFERENCE_CONFIGS.smoke.d_model)}-parameter position table and instead rotates interleaved Q/K pairs — same parameter saving regardless of KV sharing. <b>Causal masking</b> sets scores for key positions j&gt;i to −∞ before softmax, so each query attends only to itself and earlier tokens.</p>`;
  body.innerHTML = tbl;
}

// =====================================================================
// 3. RESOURCE CALCULATOR
// =====================================================================
const calcState = {
  vocab_size: 512, context_length: 256, d_model: 256, num_heads: 8,
  num_layers: 4, ffn_dim: 1024, num_kv_heads: 8,
  position_encoding: "learned", normalization: "layernorm", feedforward: "gelu",
  tie_embeddings: true, batch: 1, precision: "fp32", optimizer: "adamw",
  activationCheckpointing: false,
};

const CALC_FORMULAS = {
  params: { title: "Parameter count", formula: "VD + P + L(A + M + 2N) + N", note: "P = CD (learned) or 0 (RoPE); A, M, N are per-block attention, FFN, and norm counts. DESIGN.md." },
  paramMem: { title: "Parameter memory", formula: "params × 4 bytes", note: "FP32 master weights, even under mixed-precision autocast (DESIGN.md precision section)." },
  gradMem: { title: "Gradient memory", formula: "params × 4 bytes", note: "One FP32 gradient per trainable parameter." },
  optMem: { title: "Optimizer state", formula: "params × state_bytes", note: "AdamW/Adam keep two FP32 moments (8 B/param); SGD keeps none." },
  actMem: { title: "Activation memory (estimate)", formula: "L · B · (≈6·T·D + Hq·T·T) · dtype", note: "Rough estimate of retained forward activations in the autocast dtype; not a measured value." },
  attnFlops: { title: "Attention compute", formula: "4 · B · Hq · T² · d per forward", note: "Score and context matmuls; quadratic in sequence length." },
  trainFlops: { title: "Training FLOPs / step", formula: "3·(blocks+head) + ckpt·blocks", note: "Dense matmul estimate, 2 FLOPs/MAC, fwd + 2× bwd. profiling/metrics.py." },
  kvCache: { title: "KV-cache (inference)", formula: "2 · L · Hkv · d · seq · dtype", note: "Cached keys and values for autoregressive decoding; GQA/MQA shrink Hkv." },
};

function renderCalcForm() {
  const form = $("#calc-form");
  form.innerHTML = "";
  const num = (key, label, min, max, step = 1) => {
    const g = elt("div", { class: "control-group" });
    g.appendChild(elt("label", {}, label));
    const input = elt("input", { type: "number", min, max, step, value: calcState[key] });
    input.addEventListener("input", () => {
      let v = Number(input.value);
      if (Number.isFinite(v)) { calcState[key] = v; renderCalcResults(); }
    });
    g.appendChild(input);
    form.appendChild(g);
  };
  const sel = (key, label, options, full = false) => {
    const g = elt("div", { class: `control-group${full ? " full" : ""}` });
    g.appendChild(elt("label", {}, label));
    const s = elt("select");
    for (const [v, t] of options) s.appendChild(elt("option", { value: v, ...(String(v) === String(calcState[key]) ? { selected: "" } : {}) }, t));
    s.addEventListener("change", () => {
      calcState[key] = (key === "tie_embeddings" || key === "activationCheckpointing") ? s.value === "true" : s.value;
      renderCalcResults();
    });
    g.appendChild(s);
    form.appendChild(g);
  };

  num("d_model", "d_model", 8, 4096, 8);
  num("num_layers", "Layers", 1, 96);
  num("num_heads", "Query heads", 1, 64);
  num("num_kv_heads", "KV heads", 1, 64);
  num("ffn_dim", "FFN width", 8, 16384, 8);
  num("context_length", "Context (seq len)", 8, 8192, 8);
  num("vocab_size", "Vocab", 16, 262144, 16);
  num("batch", "Batch size", 1, 1024);
  sel("precision", "Precision (autocast)", [["fp32", "FP32"], ["fp16", "FP16"], ["bf16", "BF16"]]);
  sel("optimizer", "Optimizer", [["adamw", "AdamW"], ["adam", "Adam"], ["sgd", "SGD"]]);
  sel("position_encoding", "Position", [["learned", "Learned"], ["rope", "RoPE"]]);
  sel("normalization", "Norm", [["layernorm", "LayerNorm"], ["rmsnorm", "RMSNorm"]]);
  sel("feedforward", "FFN type", [["gelu", "GELU"], ["swiglu", "SwiGLU"]]);
  sel("tie_embeddings", "Tie embeddings", [["true", "Yes"], ["false", "No"]]);
  sel("activationCheckpointing", "Activation checkpointing", [["false", "Off"], ["true", "On"]], true);

  // Quick presets
  const presets = elt("div", { class: "control-group full" });
  presets.appendChild(elt("label", {}, "Load a repository configuration"));
  const prow = elt("div", { style: "display:flex;gap:6px;flex-wrap:wrap;" });
  for (const [key, cfg] of Object.entries(M.REFERENCE_CONFIGS)) {
    prow.appendChild(elt("button", { type: "button", class: "head-chip", onclick: () => {
      Object.assign(calcState, {
        vocab_size: cfg.vocab_size, context_length: cfg.context_length, d_model: cfg.d_model,
        num_heads: cfg.num_heads, num_layers: cfg.num_layers, ffn_dim: cfg.ffn_dim,
        num_kv_heads: M.resolveKvHeads(cfg), position_encoding: cfg.position_encoding,
        normalization: cfg.normalization, feedforward: cfg.feedforward, tie_embeddings: cfg.tie_embeddings,
      });
      renderCalcForm(); renderCalcResults();
    } }, cfg.label.split(" (")[0]));
  }
  presets.appendChild(prow);
  form.appendChild(presets);
}

function calcCfg() {
  const c = { ...calcState };
  // sanitize divisibility
  if (c.d_model % c.num_heads !== 0) c.num_heads = Math.max(1, Math.min(c.num_heads, c.d_model));
  if (c.num_heads % c.num_kv_heads !== 0) c.num_kv_heads = c.num_heads;
  if (c.num_kv_heads > c.num_heads) c.num_kv_heads = c.num_heads;
  return {
    vocab_size: c.vocab_size, context_length: c.context_length, d_model: c.d_model,
    num_heads: c.num_heads, num_layers: c.num_layers, ffn_dim: c.ffn_dim,
    num_kv_heads: c.num_kv_heads === c.num_heads ? null : c.num_kv_heads,
    position_encoding: c.position_encoding, normalization: c.normalization,
    feedforward: c.feedforward, tie_embeddings: c.tie_embeddings,
  };
}

function renderCalcResults() {
  const cfg = calcCfg();
  const est = M.resourceEstimate(cfg, {
    batch: calcState.batch, precision: calcState.precision,
    optimizer: calcState.optimizer, activationCheckpointing: calcState.activationCheckpointing,
  });
  const wrap = $("#calc-results");
  wrap.innerHTML = "";
  const card = (group, lbl, val, unit, pill, formulaKey) => {
    const c = elt("div", { class: `result-card group-${group}` });
    c.appendChild(elt("div", { class: "lbl" }, lbl,
      pill ? elt("span", { class: `pill pill-${pill}` }, pill === "theory" ? "estimate" : pill) : null));
    c.appendChild(elt("div", { class: "val" }, val, unit ? elt("span", { class: "unit" }, " " + unit) : null));
    const f = CALC_FORMULAS[formulaKey];
    c.dataset.ttTitle = f.title;
    c.dataset.ttFormula = f.formula;
    c.dataset.ttNote = f.note;
    attachCardTip(c);
    return c;
  };
  wrap.appendChild(card("param", "Parameters", M.fmtInt(est.counts.total), "", "theory", "params"));
  wrap.appendChild(card("mem", "Parameter memory", fmtBytes(est.paramBytes), "", "theory", "paramMem"));
  wrap.appendChild(card("mem", "Gradient memory", fmtBytes(est.gradBytes), "", "theory", "gradMem"));
  wrap.appendChild(card("mem", "Optimizer state", fmtBytes(est.optBytes), M.OPTIMIZER_STATE[calcState.optimizer].label, "theory", "optMem"));
  wrap.appendChild(card("mem", "Activation memory", fmtBytes(est.activation), `batch ${calcState.batch}`, "theory", "actMem"));
  wrap.appendChild(card("mem", "Training footprint", fmtBytes(est.totalTraining), "params+grad+opt+act", "theory", "paramMem"));
  wrap.appendChild(card("compute", "Attention compute", fmtFlops(est.attnFlops), "per forward", "theory", "attnFlops"));
  wrap.appendChild(card("compute", "Training FLOPs", fmtFlops(est.trainFlops), "per step", "theory", "trainFlops"));
  wrap.appendChild(card("compute", "Attention cost", `O(T²) = ${M.fmtInt(est.quadraticNote)}`, "T² term", "theory", "attnFlops"));
  wrap.appendChild(card("param", "KV-cache / token", fmtBytes(est.kvCachePerToken), "inference", "theory", "kvCache"));
  wrap.appendChild(card("param", "KV-cache full ctx", fmtBytes(est.kvCacheFull), `seq ${cfg.context_length}`, "theory", "kvCache"));
}

function attachCardTip(c) {
  c.addEventListener("mousemove", (e) => {
    const t = $("#tooltip");
    t.innerHTML = `<div class="tt-title">${c.dataset.ttTitle}</div><span class="tt-formula">${c.dataset.ttFormula}</span><div>${c.dataset.ttNote}</div>`;
    t.hidden = false;
    t.style.left = Math.min(e.clientX + 14, window.innerWidth - 340) + "px";
    t.style.top = (e.clientY + 14) + "px";
  });
  c.addEventListener("mouseleave", () => ($("#tooltip").hidden = true));
}

function renderCalcAssumptions() {
  const body = $("#calc-assumptions .variant-body");
  body.innerHTML = `
    <ul>
      <li><b>Parameters</b> use the exact decoder formula in <code>DESIGN.md</code>; counts match
      <code>tests/test_model.py</code> and the bundled fixtures (e.g. smoke MHA = ${M.fmtInt(M.parameterCount(M.REFERENCE_CONFIGS.smoke).total)}).</li>
      <li><b>Parameter, gradient, and optimizer memory</b> assume FP32 master copies regardless of autocast
      precision, as the engine keeps parameters and optimizer state in FP32.</li>
      <li><b>Activation memory</b> is a documented <i>estimate</i>: ≈6 D-width residual buffers plus the
      [Hq, T, T] score tensor per layer, in the compute dtype. Real peaks depend on the autograd graph and the
      allocator; see the measured GPU peaks in the dashboard.</li>
      <li><b>Training FLOPs</b> are the dense-matmul estimate from <code>profiling/metrics.py</code>
      (2 FLOPs/MAC, forward + 2× backward, +1 block forward when checkpointing). They exclude softmax, norms,
      activations, and pointwise work.</li>
      <li><b>KV-cache</b> counts cached K and V for autoregressive inference; GQA/MQA reduce it by using fewer
      KV heads.</li>
      <li>These are theoretical figures. They are never presented as empirical results.</li>
    </ul>`;
}

// =====================================================================
// 4. PERFORMANCE DASHBOARD
// =====================================================================
const STUDY_KEYS = {
  "cpu_tokens": { evidence: "tokens", label: "CPU · matched tokens", resourceAxis: "estimated_matmul_flops", frontierAxis: "estimated_matmul_flops" },
  "cpu_parameters": { evidence: "parameters", label: "CPU · matched parameters", resourceAxis: "estimated_matmul_flops", frontierAxis: "estimated_matmul_flops" },
  "cpu_wall_time": { evidence: "wall-time", label: "CPU · fixed active time", resourceAxis: "training_seconds", frontierAxis: "training_seconds" },
  "cuda_peak_memory": { evidence: "peak-memory", label: "GPU · fixed 1 GiB CUDA memory", resourceAxis: "peak_allocated_cuda_bytes", frontierAxis: "peak_allocated_cuda_bytes" },
};

const dashState = { study: "cpu_tokens", candidate: "conventional", seed: "42" };

function renderDashControls() {
  const wrap = $("#dash-controls");
  wrap.innerHTML = "";
  const studySel = elt("select");
  for (const [k, v] of Object.entries(STUDY_KEYS)) studySel.appendChild(elt("option", { value: k, ...(k === dashState.study ? { selected: "" } : {}) }, v.label));
  studySel.addEventListener("change", () => {
    dashState.study = studySel.value;
    const cands = candidatesForStudy();
    if (!cands.includes(dashState.candidate)) dashState.candidate = cands[0];
    renderDashControls(); renderDashboard();
  });
  wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, "Study / protocol"), studySel));

  const candSel = elt("select");
  for (const c of candidatesForStudy()) candSel.appendChild(elt("option", { value: c, ...(c === dashState.candidate ? { selected: "" } : {}) }, c));
  candSel.addEventListener("change", () => { dashState.candidate = candSel.value; renderDashboard(); });
  wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, "Candidate"), candSel));

  const seeds = seedsForCandidate();
  const seedSeg = elt("div", { class: "seg" });
  for (const s of seeds) {
    const b = elt("button", { type: "button", "aria-pressed": String(s === dashState.seed) }, `seed ${s}`);
    b.addEventListener("click", () => { dashState.seed = s; renderDashboard(); });
    seedSeg.appendChild(b);
  }
  wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, "Seed"), seedSeg));
}

function candidatesForStudy() {
  const curves = DATA.curves.studies[dashState.study];
  return curves ? Object.keys(curves.candidates).sort() : [];
}
function seedsForCandidate() {
  const curves = DATA.curves.studies[dashState.study];
  const c = curves?.candidates[dashState.candidate];
  return c ? Object.keys(c).sort() : ["42"];
}

function renderDashMeta() {
  const info = STUDY_KEYS[dashState.study];
  const ev = DATA.experiments[info.evidence];
  const trial = (ev.trials || []).find((t) => t.candidate === dashState.candidate && String(t.seed) === dashState.seed);
  const meta = $("#dash-meta");
  meta.innerHTML = "";
  const add = (k, v) => meta.appendChild(elt("span", {}, `${k}: `, elt("b", {}, v)));
  add("device", ev.environment.device);
  add("torch", ev.environment.torch);
  add("protocol", ev.protocol.protocol);
  if (ev.protocol.train_tokens) add("budget", `${M.fmtInt(ev.protocol.train_tokens)} tokens`);
  if (ev.protocol.train_seconds) add("budget", `${ev.protocol.train_seconds}s active`);
  if (ev.protocol.peak_allocated_cuda_bytes) add("cap", fmtBytes(ev.protocol.peak_allocated_cuda_bytes));
  add("selected winner", ev.selected_candidate);
  if (trial) {
    add("params", M.fmtInt(trial.parameters));
    add("eff. precision", trial.effective_precision);
    add("val CE", trial.validation_cross_entropy.toFixed(4));
    if (trial.peak_allocated_cuda_bytes) add("peak alloc", fmtBytes(trial.peak_allocated_cuda_bytes));
    if (trial.skipped_updates) add("skipped updates", String(trial.skipped_updates));
  }
}

function renderDashboard() {
  renderDashMeta();
  const curves = DATA.curves.studies[dashState.study].candidates;
  const series = curves[dashState.candidate]?.[dashState.seed];
  const info = STUDY_KEYS[dashState.study];
  const ev = DATA.experiments[info.evidence];

  if (series) {
    lineChart($("#chart-loss"),
      [{ label: `${dashState.candidate} s${dashState.seed}`, color: "var(--accent)", points: series.steps.map((s, i) => ({ x: s, y: series.loss[i] })) }],
      { xLabel: "update", yLabel: "train loss", dots: false });
    lineChart($("#chart-lr"),
      [{ label: "learning rate", color: "var(--teal)", points: series.steps.map((s, i) => ({ x: s, y: series.learning_rate[i] })) }],
      { xLabel: "update", yLabel: "lr", yFormat: (v) => v.toExponential(0) });
    lineChart($("#chart-gnorm"),
      [{ label: "pre-clip grad norm", color: "var(--amber)", points: series.steps.map((s, i) => ({ x: s, y: series.gradient_norm[i] })) }],
      { xLabel: "update", yLabel: "‖g‖" });
    lineChart($("#chart-val"),
      [{ label: "validation CE", color: "var(--violet)", points: series.validation_steps.map((s, i) => ({ x: s, y: series.validation_cross_entropy[i] })) }],
      { xLabel: "update", yLabel: "val CE", dots: true });
  }

  // Candidate comparison bar chart (val CE across all candidates in study).
  const scores = (ev.candidate_scores || []).slice().sort((a, b) => a.validation_cross_entropy - b.validation_cross_entropy);
  barChart($("#chart-compare"), scores.map((s) => ({
    label: s.candidate, value: s.validation_cross_entropy,
    color: s.candidate === ev.selected_candidate ? "var(--accent)" : (s.candidate === dashState.candidate ? "var(--teal)" : "var(--text-faint)"),
  })), { yFormat: (v) => v.toFixed(2), tipFormat: (v) => v.toFixed(4) });
  $("#cmp-x-label").textContent = `Final validation CE by candidate — ${info.label}`;

  // Pareto scatter: quality vs resource.
  const axis = info.resourceAxis;
  const pts = (ev.candidate_scores || [])
    .filter((s) => s[axis] != null)
    .map((s) => ({
      id: s.candidate, label: s.candidate,
      x: axis === "estimated_matmul_flops" ? s[axis] / 1e6 : (axis === "peak_allocated_cuda_bytes" ? s[axis] / (1024 * 1024) : s[axis]),
      y: s.validation_cross_entropy,
    }));
  const frontier = ev.pareto_frontiers[info.frontierAxis] || [];
  const axisLabel = {
    estimated_matmul_flops: "Est. matmul MFLOPs",
    parameters: "Trainable parameters",
    training_seconds: "Training seconds",
    peak_allocated_cuda_bytes: "Peak allocated CUDA (MiB)",
  }[axis];
  scatterChart($("#chart-pareto"), pts, {
    xLabel: axisLabel, yLabel: "dev cross-entropy",
    frontier, selected: dashState.candidate,
    xFormat: (v) => (axis === "parameters" ? M.fmtInt(v) : v.toFixed(axis === "training_seconds" ? 2 : 0)),
    yFormat: (v) => v.toFixed(3),
  });
}

// =====================================================================
// 5. ABLATION EXPLORER
// =====================================================================
const ablState = { study: "tokens" };
const ABL_STUDIES = {
  "tokens": "CPU · matched tokens (ref: conventional)",
  "parameters": "CPU · matched parameters (ref: conventional)",
  "wall-time": "CPU · fixed active time (ref: conventional)",
  "peak-memory": "GPU · fixed CUDA memory (ref: conventional)",
};

function renderAblControls() {
  const wrap = $("#abl-controls");
  wrap.innerHTML = "";
  const sel = elt("select");
  for (const [k, v] of Object.entries(ABL_STUDIES)) sel.appendChild(elt("option", { value: k, ...(k === ablState.study ? { selected: "" } : {}) }, v));
  sel.addEventListener("change", () => { ablState.study = sel.value; renderAblations(); });
  wrap.appendChild(elt("div", { class: "control-group" }, elt("label", {}, "Study"), sel));
}

function renderAblProvenance() {
  const ev = DATA.experiments[ablState.study];
  const wrap = $("#abl-provenance");
  wrap.innerHTML = "";
  const add = (k, v) => wrap.appendChild(elt("span", {}, `${k}: `, elt("b", {}, v)));
  add("device", ev.environment.device);
  add("dataset", `${ev.dataset_identity.source} @ ${ev.dataset_identity.config.revision.slice(0, 8)}`);
  add("docs", `${ev.dataset_identity.config.train_documents}tr/${ev.dataset_identity.config.validation_documents}dev/${ev.dataset_identity.config.test_documents}test`);
  add("seeds", ev.seeds.join(", "));
  add("reference", ev.reference);
  if (ev.protocol.train_tokens) add("budget", `${M.fmtInt(ev.protocol.train_tokens)} targets`);
  if (ev.protocol.train_seconds) add("budget", `${ev.protocol.train_seconds}s active`);
  if (ev.protocol.peak_allocated_cuda_bytes) add("cap", fmtBytes(ev.protocol.peak_allocated_cuda_bytes));
  add("search cost", `${M.fmtInt(ev.search_cost.training_scored_tokens)} train targets · ${ev.search_cost.training_wall_seconds.toFixed(1)}s`);
}

function renderAblations() {
  renderAblControls();
  renderAblProvenance();
  const ev = DATA.experiments[ablState.study];
  const ablations = (ev.ablations || [])
    .filter((a) => a.candidate !== ev.reference && a.mean_validation_cross_entropy_delta != null)
    .sort((a, b) => a.mean_validation_cross_entropy_delta - b.mean_validation_cross_entropy_delta);

  barChart($("#abl-chart"), ablations.map((a) => ({
    label: a.candidate, value: a.mean_validation_cross_entropy_delta,
  })), { yFormat: (v) => v.toFixed(3), tipFormat: (v) => v.toFixed(6) });

  // table
  const tbl = $("#abl-table");
  tbl.innerHTML = "";
  const head = elt("tr", {},
    elt("th", {}, "Candidate"),
    elt("th", { class: "num" }, "Seed 42 Δ"),
    elt("th", { class: "num" }, "Seed 43 Δ"),
    elt("th", { class: "num" }, "Mean Δ CE"),
    elt("th", { class: "num" }, "SD"),
    elt("th", {}, "Changed settings"));
  tbl.appendChild(elt("thead", {}, head));
  const body = elt("tbody");
  const rejected = (ev.ablations || []).filter((a) => a.mean_validation_cross_entropy_delta == null);
  for (const a of ablations) {
    const s42 = a.paired_seeds.find((p) => p.seed === 42)?.validation_cross_entropy_delta;
    const s43 = a.paired_seeds.find((p) => p.seed === 43)?.validation_cross_entropy_delta;
    const cls = a.mean_validation_cross_entropy_delta < 0 ? "delta-neg" : (a.mean_validation_cross_entropy_delta > 1e-9 ? "delta-pos" : "");
    body.appendChild(elt("tr", {},
      elt("td", {}, elt("code", {}, a.candidate)),
      elt("td", { class: "num" }, s42 != null ? s42.toFixed(6) : "—"),
      elt("td", { class: "num" }, s43 != null ? s43.toFixed(6) : "—"),
      elt("td", { class: `num ${cls}` }, (a.mean_validation_cross_entropy_delta >= 0 ? "+" : "") + a.mean_validation_cross_entropy_delta.toFixed(6)),
      elt("td", { class: "num" }, a.sample_sd_delta != null ? a.sample_sd_delta.toFixed(6) : "—"),
      elt("td", {}, describeChange(a.settings_changed))));
  }
  for (const a of rejected) {
    body.appendChild(elt("tr", {},
      elt("td", {}, elt("code", {}, a.candidate)),
      elt("td", { class: "num" }, "—"),
      elt("td", { class: "num" }, "—"),
      elt("td", { class: "num" }, elt("span", { class: "muted" }, `rejected (${Object.keys(a.outcomes)[0]})`)),
      elt("td", { class: "num" }, "—"),
      elt("td", {}, describeChange(a.settings_changed))));
  }
  tbl.appendChild(body);
}

function describeChange(changed) {
  const parts = [];
  for (const scope of ["model", "training"]) {
    for (const [k, v] of Object.entries(changed[scope] || {})) {
      if (Array.isArray(v)) parts.push(`${k}: ${v[0]} → ${v[1]}`);
    }
  }
  return parts.length ? parts.join("; ") : "—";
}

// =====================================================================
// 6. REPORT
// =====================================================================
function renderReport() {
  const grid = $("#report-grid");
  for (const card of REPORT_CARDS) {
    grid.appendChild(elt("div", { class: "report-card" }, elt("h3", {}, card.title), elt("div", { html: card.body })));
  }
}

// =====================================================================
// BOOTSTRAP
// =====================================================================
async function main() {
  try {
    const [fixtures, curves, manifest] = await Promise.all([
      loadJson("data/fixtures.json"),
      loadJson("data/training-curves.json"),
      loadJson("data/experiments/tinystories-manifest.json"),
    ]);
    DATA.fixtures = fixtures;
    DATA.curves = curves;
    DATA.manifest = manifest;

    const evKeys = ["tokens", "parameters", "wall-time", "peak-memory"];
    DATA.experiments = {};
    await Promise.all(evKeys.map(async (k) => {
      DATA.experiments[k] = await loadJson(`data/experiments/${k}.json`);
    }));

    initTheme();
    renderHero();
    renderArchitecture();
    renderAttnControls();
    renderVariantNotes();
    refreshAttn();
    renderCalcForm();
    renderCalcResults();
    renderCalcAssumptions();
    renderDashControls();
    renderDashboard();
    renderAblations();
    renderReport();
  } catch (err) {
    document.getElementById("main").innerHTML =
      `<div class="panel"><h2>Could not load showcase data</h2><p class="panel-sub">${err.message}. Serve this directory over HTTP (ES modules and fetch do not work from <code>file://</code>): <code>python -m http.server</code> then open the printed URL.</p></div>`;
    console.error(err);
  }
}

main();
