// KV Router showcase — app wiring. Vanilla ES modules, no dependencies.
import { simulate } from "./js/engine.js";
import { makePolicy, AdaptiveSLOAware, POLICY_NAMES } from "./js/routing.js";
import { summarize } from "./js/metrics.js";
import { generateTrace, DEFAULT_WORKLOAD } from "./js/workload.js";
import { barChart, groupedBarChart, intervalChart, scatterChart, PALETTE } from "./js/charts.js";
import {
  POLICY_INFO, ARCH_NODES, DEPTH_CARDS, methodologyHtml, REPRO_COMMANDS,
} from "./js/content.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

// ---------------- theme ----------------
(function theme() {
  const saved = localStorage.getItem("kvr-theme");
  if (saved) document.documentElement.setAttribute("data-theme", saved);
  $("#theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("kvr-theme", next);
    // redraw charts that are visible so SVG var()-driven colors refresh immediately
    window.dispatchEvent(new Event("kvr-redraw"));
  });
})();

// ---------------- shared helpers ----------------
function workerFleet({ count, cacheBlocks, metadataDelayUs = 0, blockSize = 8, maxSeq = 4 }) {
  const base = { prefillUsPerToken: 14, decodeUsPerToken: 24, overheadUs: 15 };
  const alt = { prefillUsPerToken: 21, decodeUsPerToken: 36, overheadUs: 15 };
  const fleet = [];
  for (let i = 0; i < count; i++) {
    fleet.push({
      workerId: `worker-${String(i).padStart(4, "0")}`,
      maxSequences: maxSeq,
      latency: i % 2 ? base : base, // homogeneous by default in the showcase
      cache: cacheBlocks ? { capacityBlocks: cacheBlocks, blockSizeTokens: blockSize, metadataDelayUs } : null,
    });
  }
  return fleet;
}

function policyColor(name) {
  return PALETTE[POLICY_NAMES.indexOf(name) % PALETTE.length];
}

// prefix color map: deterministic by shared prompt prefix tokens
const prefixColorCache = new Map();
function prefixColor(promptTokens) {
  // use the first 8 tokens (system + popular prefix region) as the grouping key
  const key = promptTokens.slice(0, 8).join(",");
  if (!prefixColorCache.has(key)) {
    let h = 0;
    for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    prefixColorCache.set(key, `hsl(${h % 360} 68% 58%)`);
  }
  return prefixColorCache.get(key);
}

// ============================================================
// 2. PLAYGROUND
// ============================================================
const Playground = (() => {
  const policySel = $("#pg-policy");
  const hint = $("#pg-policy-hint");
  POLICY_NAMES.forEach((n) => {
    const opt = document.createElement("option");
    opt.value = n;
    opt.textContent = POLICY_INFO[n].label;
    policySel.appendChild(opt);
  });
  policySel.value = "adaptive";

  const bind = (id, outId, fmt = (v) => v) => {
    const el = $("#" + id), out = outId ? $("#" + outId) : null;
    const update = () => { if (out) out.textContent = fmt(el.value); };
    el.addEventListener("input", update);
    update();
    return el;
  };
  const cWorkers = bind("pg-workers", "pg-workers-val");
  const cRate = bind("pg-rate", "pg-rate-val");
  const cReuse = bind("pg-reuse", "pg-reuse-val", (v) => Number(v).toFixed(2));
  const cCache = bind("pg-cache", "pg-cache-val");
  const cDelay = bind("pg-delay", "pg-delay-val");
  const cSpeed = bind("pg-speed", "pg-speed-val", (v) => Number(v).toFixed(2) + "×");
  const cPattern = $("#pg-pattern");
  const cSeed = $("#pg-seed");

  function updateHint() { hint.textContent = POLICY_INFO[policySel.value].hint; }
  policySel.addEventListener("change", updateHint);
  updateHint();

  let state = null; // { events, workers, idx, virtNow, raf, playing, startWall, startVirt }
  let anim = null;

  const queueEl = $("#pg-queue");
  const workersEl = $("#pg-workers-view");
  const clockEl = $("#pg-clock");
  const metricsEl = $("#pg-metrics");
  const balancerPolicy = $("#pg-balancer-policy");

  function buildTrace() {
    const wl = {
      ...structuredClone(DEFAULT_WORKLOAD),
      durationUs: 60000,
      arrivalRateRps: Number(cRate.value),
      arrivalPattern: cPattern.value,
      reuseProbability: Number(cReuse.value),
    };
    if (wl.reuseProbability === 0) wl.popularPrefixTokens = 0;
    return generateTrace(wl, Number(cSeed.value) >>> 0);
  }

  function run() {
    const trace = buildTrace();
    const fleet = workerFleet({
      count: Number(cWorkers.value),
      cacheBlocks: Number(cCache.value),
      metadataDelayUs: Number(cDelay.value),
    });
    const policy = makePolicy(policySel.value, { seed: 17, adaptive: new AdaptiveSLOAware() });
    const requests = trace.entries.map((e) => e.request);
    const result = simulate(fleet, requests, {
      policy,
      window: { startUs: 0, endUs: trace.durationUs },
      collectEvents: true,
    });
    // index requests for rendering
    const reqById = new Map(requests.map((r) => [r.requestId, r]));
    // merge arrivals into the trace timeline (engine trace already has routes;
    // arrivals happen at route time). Sort events by time.
    const events = result.trace.slice().sort((a, b) => a.t - b.t);
    balancerPolicy.textContent = POLICY_INFO[policySel.value].label;

    // worker view model
    const workers = new Map();
    for (const w of fleet) {
      workers.set(w.workerId, {
        id: w.workerId, cacheBlocks: w.cache ? w.cache.capacityBlocks : 0,
        used: 0, queue: 0, batch: 0, maxSeq: w.maxSequences, busyUntil: 0, completed: 0,
      });
    }
    renderWorkers(workers);
    return { events, workers, reqById, result, trace, idx: 0, virtNow: 0, duration: trace.durationUs,
      counts: { routed: 0, hits: 0, misses: 0, evicted: 0, completed: 0 }, queue: [] };
  }

  function renderWorkers(workers) {
    workersEl.innerHTML = "";
    for (const w of workers.values()) {
      const tile = document.createElement("div");
      tile.className = "worker-tile";
      tile.id = "wt-" + w.id;
      const cells = w.cacheBlocks
        ? Array.from({ length: Math.min(w.cacheBlocks, 64) }, () => '<span class="cache-cell"></span>').join("")
        : '<span class="meter-label">cache disabled</span>';
      tile.innerHTML = `
        <div class="worker-head">
          <span class="worker-name">${w.id}</span>
          <span class="worker-util" id="wu-${w.id}">0 done</span>
        </div>
        <div class="worker-bars">
          <div class="cache-grid" id="wc-${w.id}" aria-label="cache occupancy">${cells}</div>
          <div class="worker-queue-meter">
            <div class="meter-label">queue <span id="wq-${w.id}">0</span></div>
            <div class="meter"><div class="meter-fill load" id="wqf-${w.id}" style="width:0%"></div></div>
            <div class="meter-label" style="margin-top:6px">batch</div>
            <div class="batch-dots" id="wb-${w.id}"></div>
          </div>
        </div>`;
      workersEl.appendChild(tile);
      const dots = $("#wb-" + w.id);
      for (let i = 0; i < w.maxSeq; i++) {
        const d = document.createElement("span");
        d.className = "batch-dot";
        dots.appendChild(d);
      }
    }
  }

  function updateWorkerTile(w) {
    const grid = $("#wc-" + w.id);
    if (grid && w.cacheBlocks) {
      const shown = Math.min(w.cacheBlocks, 64);
      const used = w.used || 0;
      const pinned = w.pinned || 0;
      const fill = Math.round((used / w.cacheBlocks) * shown);
      const pinFill = Math.round((pinned / w.cacheBlocks) * shown);
      [...grid.children].forEach((cell, i) => {
        cell.style.background = i < fill ? "var(--accent-2)" : "var(--grid)";
        cell.classList.toggle("pinned", i < pinFill);
      });
    }
    const q = $("#wq-" + w.id); if (q) q.textContent = w.queue;
    const qf = $("#wqf-" + w.id); if (qf) qf.style.width = Math.min(100, w.queue * 12) + "%";
    const u = $("#wu-" + w.id); if (u) u.textContent = w.completed + " done";
    const dots = $("#wb-" + w.id);
    if (dots) [...dots.children].forEach((d, i) => d.classList.toggle("active", i < w.batch));
  }

  function pulse(id) {
    const t = $("#wt-" + id);
    if (!t) return;
    t.classList.add("pulse");
    setTimeout(() => t.classList.remove("pulse"), 220);
  }

  function renderQueue(st) {
    // show up to 10 most recent queued-but-not-started requests
    const items = st.queue.slice(-10).reverse();
    queueEl.innerHTML = "";
    for (const q of items) {
      const req = st.reqById.get(q.requestId);
      const div = document.createElement("div");
      div.className = "q-item";
      const nblocks = Math.min(6, Math.floor(req.promptTokens.length / 8));
      const blocks = Array.from({ length: nblocks })
        .map(() => `<span class="q-block" style="background:${prefixColor(req.promptTokens)}"></span>`)
        .join("");
      div.innerHTML = `<span class="q-prefix">${blocks}</span>
        <span class="q-id">${q.requestId.replace("request-", "r")}</span>
        <span class="q-class">→ ${q.workerId.replace("worker-", "w")}</span>`;
      queueEl.appendChild(div);
    }
  }

  function applyEvent(st, ev) {
    const w = ev.workerId ? st.workers.get(ev.workerId) : null;
    switch (ev.kind) {
      case "route":
        st.counts.routed++;
        st.queue.push({ requestId: ev.requestId, workerId: ev.workerId });
        if (st.workers.get(ev.workerId)) st.workers.get(ev.workerId).queue++;
        pulse(ev.workerId);
        break;
      case "cache_hit": st.counts.hits++; flashWorker(ev.workerId, true); break;
      case "cache_miss": st.counts.misses++; break;
      case "iter_start":
        if (w) {
          w.batch = ev.batch;
          w.used = ev.usedBlocks;
          w.pinned = ev.pinnedBlocks;
          w.queue = ev.queue;
        }
        break;
      case "complete":
        if (w) {
          w.completed++;
          w.batch = Math.max(0, w.batch - 1);
          w.used = ev.usedBlocks;
          w.pinned = ev.pinnedBlocks;
        }
        st.counts.completed++;
        st.queue = st.queue.filter((q) => q.requestId !== ev.requestId);
        break;
    }
  }

  function flashWorker(id, hit) {
    const grid = $("#wc-" + id);
    if (grid) {
      grid.classList.add("hit-flash");
      setTimeout(() => grid.classList.remove("hit-flash"), 480);
    }
  }

  function renderMetrics(st) {
    const c = st.counts;
    const hitRate = c.hits + c.misses ? (c.hits / (c.hits + c.misses)) * 100 : 0;
    metricsEl.innerHTML = `
      ${lm(c.routed, "requests routed")}
      ${lm(c.completed, "completed")}
      ${lm(hitRate.toFixed(0) + "%", "cache hit rate")}
      ${lm(st.queue.length, "in queue")}
      ${lm((st.virtNow / 1000).toFixed(1) + " ms", "virtual time")}`;
  }
  const lm = (v, l) => `<div class="lm-card"><div class="lm-val">${v}</div><div class="lm-label">${l}</div></div>`;

  function tick(ts) {
    const st = state;
    if (!st || !st.playing) return;
    if (!st.startWall) { st.startWall = ts; st.startVirt = st.virtNow; }
    const speed = Number(cSpeed.value);
    // map wall-clock to virtual time; 60 ms virtual horizon over ~12s at 1x
    const virtPerMs = (st.duration / 12000) * speed;
    st.virtNow = st.startVirt + (ts - st.startWall) * virtPerMs;

    while (st.idx < st.events.length && st.events[st.idx].t <= st.virtNow) {
      applyEvent(st, st.events[st.idx]);
      st.idx++;
    }
    clockEl.textContent = `t = ${Math.round(st.virtNow)} µs`;
    for (const w of st.workers.values()) updateWorkerTile(w);
    renderQueue(st);
    renderMetrics(st);

    if (st.idx >= st.events.length && st.virtNow >= st.duration) {
      stop();
      return;
    }
    anim = requestAnimationFrame(tick);
  }

  function start() {
    if (!state) { state = run(); }
    state.playing = true;
    state.startWall = 0;
    $("#pg-start").disabled = true;
    $("#pg-pause").disabled = false;
    anim = requestAnimationFrame(tick);
  }
  function pause() {
    if (state) { state.playing = false; state.startWall = 0; }
    cancelAnimationFrame(anim);
    $("#pg-start").disabled = false;
    $("#pg-pause").disabled = true;
    $("#pg-start").textContent = "Resume";
  }
  function stop() {
    if (state) state.playing = false;
    cancelAnimationFrame(anim);
    $("#pg-start").disabled = false;
    $("#pg-pause").disabled = true;
    $("#pg-start").textContent = "Start";
  }
  function step() {
    if (!state) state = run();
    state.playing = false;
    cancelAnimationFrame(anim);
    // advance to the next event time
    if (state.idx < state.events.length) {
      const target = state.events[state.idx].t;
      state.virtNow = target;
      while (state.idx < state.events.length && state.events[state.idx].t <= state.virtNow) {
        applyEvent(state, state.events[state.idx]); state.idx++;
      }
      clockEl.textContent = `t = ${Math.round(state.virtNow)} µs`;
      for (const w of state.workers.values()) updateWorkerTile(w);
      renderQueue(state); renderMetrics(state);
    }
    $("#pg-start").textContent = "Resume";
    $("#pg-start").disabled = false;
  }
  function reset() {
    stop();
    state = null;
    queueEl.innerHTML = "";
    metricsEl.innerHTML = "";
    clockEl.textContent = "t = 0 µs";
    balancerPolicy.textContent = POLICY_INFO[policySel.value].label;
    $("#pg-start").textContent = "Start";
    // render an empty fleet preview
    const fleet = workerFleet({ count: Number(cWorkers.value), cacheBlocks: Number(cCache.value) });
    const workers = new Map(fleet.map((w) => [w.workerId, {
      id: w.workerId, cacheBlocks: w.cache ? w.cache.capacityBlocks : 0,
      used: 0, queue: 0, batch: 0, maxSeq: w.maxSequences, completed: 0,
    }]));
    renderWorkers(workers);
  }

  $("#pg-start").addEventListener("click", start);
  $("#pg-pause").addEventListener("click", pause);
  $("#pg-step").addEventListener("click", step);
  $("#pg-reset").addEventListener("click", reset);
  // reconfiguring resets so the next start uses fresh settings
  [cWorkers, cRate, cReuse, cCache, cDelay, cPattern, cSeed, policySel].forEach((el) =>
    el.addEventListener("change", () => { if (state) reset(); })
  );

  reset();
  return { reset };
})();

// ============================================================
// 3. COMPARISON
// ============================================================
const Comparison = (() => {
  const bind = (id, outId, fmt = (v) => v) => {
    const el = $("#" + id), out = $("#" + outId);
    const u = () => (out.textContent = fmt(el.value));
    el.addEventListener("input", u); u();
    return el;
  };
  bind("cmp-workers", "cmp-workers-val");
  bind("cmp-rate", "cmp-rate-val");
  bind("cmp-cache", "cmp-cache-val");
  bind("cmp-reuse", "cmp-reuse-val", (v) => Number(v).toFixed(2));

  const metricDefs = {
    slo_goodput: { label: "SLO goodput (rps)", get: (m) => m.cohort.sloGoodputRequestsPerS, digits: 0, higher: true, unit: "rps" },
    slo_attainment: { label: "SLO attainment", get: (m) => (m.cohort.sloAttainment ?? 0) * 100, digits: 1, higher: true, unit: "%" },
    ttft_p95: { label: "TTFT p95 (µs)", get: (m) => m.cohort.ttftUs.p95 ?? 0, digits: 0, higher: false, unit: "µs" },
    ttft_p99: { label: "TTFT p99 (µs)", get: (m) => m.cohort.ttftUs.p99 ?? 0, digits: 0, higher: false, unit: "µs" },
    throughput: { label: "Throughput (rps)", get: (m) => m.activity.requestThroughputPerS, digits: 0, higher: true, unit: "rps" },
    hit_ratio: { label: "Cache hit ratio", get: (m) => (m.cache.tokenHitRatio ?? 0) * 100, digits: 1, higher: true, unit: "%" },
    util_imbalance: { label: "Utilization imbalance", get: (m) => m.activity.workerUtilizationStddev * 100, digits: 2, higher: false, unit: "pp" },
  };

  let lastRows = null;

  function run() {
    $("#cmp-status").textContent = "running…";
    setTimeout(() => {
      const wl = {
        ...structuredClone(DEFAULT_WORKLOAD),
        arrivalRateRps: Number($("#cmp-rate").value),
        arrivalPattern: $("#cmp-pattern").value,
        reuseProbability: Number($("#cmp-reuse").value),
      };
      if (wl.reuseProbability === 0) wl.popularPrefixTokens = 0;
      const seed = Number($("#cmp-seed").value) >>> 0;
      const trace = generateTrace(wl, seed);
      const jsTrace = { durationUs: trace.durationUs, entries: trace.entries };
      const requests = trace.entries.map((e) => e.request);
      const fleet = workerFleet({ count: Number($("#cmp-workers").value), cacheBlocks: Number($("#cmp-cache").value) });
      const workerLat = new Map(fleet.map((w) => [w.workerId, w.latency]));
      const window = { startUs: 20000, endUs: trace.durationUs };

      const rows = [];
      for (const name of POLICY_NAMES) {
        const policy = makePolicy(name, { seed: 17, adaptive: new AdaptiveSLOAware() });
        const result = simulate(fleet, requests, { policy, window });
        const m = summarize(jsTrace, result, workerLat);
        rows.push({ name, m });
      }
      lastRows = rows;
      $("#cmp-status").textContent = `${requests.length} requests · ${fleet.length} workers · seed ${seed}`;
      render();
    }, 10);
  }

  function render() {
    if (!lastRows) return;
    const key = $("#cmp-metric").value;
    const def = metricDefs[key] || metricDefs.slo_goodput;
    const data = lastRows
      .map((r) => ({ label: POLICY_INFO[r.name].label, value: def.get(r.m), color: policyColor(r.name), name: r.name }))
      .sort((a, b) => (def.higher ? b.value - a.value : a.value - b.value));
    barChart($("#cmp-chart"), data, { title: def.label + " by policy (live simulation)", unit: def.unit, digits: def.digits });

    // table
    const table = $("#cmp-table");
    const cols = [
      ["Policy", (r) => POLICY_INFO[r.name].label],
      ["Goodput", (r) => fmtN(r.m.cohort.sloGoodputRequestsPerS, 0)],
      ["Attain%", (r) => fmtN((r.m.cohort.sloAttainment ?? 0) * 100, 1)],
      ["TTFT p50", (r) => fmtN(r.m.cohort.ttftUs.p50, 0)],
      ["TTFT p95", (r) => fmtN(r.m.cohort.ttftUs.p95, 0)],
      ["TTFT p99", (r) => fmtN(r.m.cohort.ttftUs.p99, 0)],
      ["Thrpt", (r) => fmtN(r.m.activity.requestThroughputPerS, 0)],
      ["Util", (r) => fmtN(r.m.activity.meanWorkerUtilization * 100, 1)],
      ["Imbal", (r) => fmtN(r.m.activity.workerUtilizationStddev * 100, 2)],
      ["Hit%", (r) => fmtN((r.m.cache.tokenHitRatio ?? 0) * 100, 1)],
    ];
    const sorted = lastRows.slice().sort((a, b) => (def.higher ? def.get(b.m) - def.get(a.m) : def.get(a.m) - def.get(b.m)));
    const bestName = sorted[0].name;
    table.innerHTML =
      "<thead><tr>" + cols.map((c) => `<th>${c[0]}</th>`).join("") + "</tr></thead><tbody>" +
      sorted.map((r) => `<tr class="${r.name === bestName ? "highlight" : ""}">` +
        cols.map((c) => `<td>${c[1](r)}</td>`).join("") + "</tr>").join("") +
      "</tbody>";
  }

  $("#cmp-run").addEventListener("click", run);
  $("#cmp-metric").addEventListener("change", render);
  window.addEventListener("kvr-redraw", () => { if (lastRows && isVisible("#comparison")) render(); });
  return { run };
})();

function fmtN(v, d) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toLocaleString(undefined, { maximumFractionDigits: d });
}
function isVisible(sel) {
  const el = $(sel);
  const r = el.getBoundingClientRect();
  return r.top < window.innerHeight && r.bottom > 0;
}

// ============================================================
// 4. RESULTS (measured)
// ============================================================
const Results = (() => {
  let m5, m6, m9;

  async function load() {
    [m5, m6, m9] = await Promise.all([
      fetch("data/m5-benchmark.json").then((r) => r.json()),
      fetch("data/m6-study.json").then((r) => r.json()),
      fetch("data/m9-robustness.json").then((r) => r.json()),
    ]);
    $("#results-pyver").textContent = m5.python_version;
    $("#methodology-body").innerHTML = methodologyHtml(m5, m6, m9);
    initTabs();
    initM5();
    initM6();
    initM9();
  }

  function initTabs() {
    const tabs = $$(".tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => { t.classList.remove("active"); t.setAttribute("aria-selected", "false"); });
        tab.classList.add("active"); tab.setAttribute("aria-selected", "true");
        $$(".tabpanel").forEach((p) => (p.hidden = true));
        $("#panel-" + tab.id.replace("tab-", "")).hidden = false;
      });
    });
  }

  // ---- M5 ----
  function initM5() {
    const sel = $("#m5-scenario");
    m5.scenarios.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.name;
      opt.textContent = `${s.name} (${s.arrival_rate_rps} rps, ${s.worker_count}w, ${s.cache_blocks} blk${s.metadata_delay_us ? ", " + s.metadata_delay_us + "µs delay" : ""})`;
      sel.appendChild(opt);
    });
    const render = () => {
      const scenario = sel.value || m5.scenarios[0].name;
      const metric = metricMeta[$("#m5-metric").value] ? $("#m5-metric").value : "slo_goodput_rps";
      const rows = m5.rows.filter((r) => r.scenario === scenario);
      const higherBetter = !["ttft_p95_us", "ttft_p99_us", "utilization_stddev", "routing_overhead_ns"].includes(metric);
      const data = rows
        .map((r) => ({ label: policyLabel(r.policy), value: r[metric], color: policyColor(r.policy) }))
        .filter((d) => d.value !== null && d.value !== undefined)
        .sort((a, b) => (higherBetter ? b.value - a.value : a.value - b.value));
      const unit = metricUnit(metric);
      barChart($("#m5-chart"), data, { title: `${metricLabel(metric)} — ${scenario} (measured)`, unit, digits: metricDigits(metric) });
      const sc = m5.scenarios.find((s) => s.name === scenario);
      $("#m5-caption").textContent = `Measured mean across ${rows[0]?.n_seeds ?? 3} trace seeds. Scenario "${scenario}": ${sc.arrival_rate_rps} rps ${sc.arrival_pattern}, ${sc.worker_count} workers, ${sc.cache_blocks} cache blocks/worker${sc.metadata_delay_us ? `, ${sc.metadata_delay_us} µs metadata delay` : ""}${sc.shift_at_us ? `, popularity shift at ${(sc.shift_at_us / 1000).toFixed(0)} ms` : ""}.`;
    };
    sel.addEventListener("change", render);
    $("#m5-metric").addEventListener("change", render);
    window.addEventListener("kvr-redraw", () => { if (isVisible("#results")) render(); });
    render();
  }
  const metricMeta = {
    slo_goodput_rps: ["SLO goodput", "rps", 0], slo_attainment: ["SLO attainment", "", 3],
    ttft_p95_us: ["TTFT p95", "µs", 0], ttft_p99_us: ["TTFT p99", "µs", 0],
    throughput_rps: ["Throughput", "rps", 0], token_hit_ratio: ["Cache hit ratio", "", 3],
    utilization_stddev: ["Utilization imbalance", "", 3], routing_overhead_ns: ["Routing overhead", "ns", 0],
  };
  const metricLabel = (m) => metricMeta[m][0];
  const metricUnit = (m) => metricMeta[m][1];
  const metricDigits = (m) => metricMeta[m][2];

  // ---- M6 ----
  function initM6() {
    const order = m6.core_scenarios; // not strictly needed
    const policyOrder = Object.keys(m6.pooled_goodput_rps);
    const goodput = policyOrder.map((p) => ({
      label: policyLabel(p), value: m6.pooled_goodput_rps[p].mean, color: policyColor(p),
    })).sort((a, b) => b.value - a.value);
    barChart($("#m6-goodput"), goodput, { title: "Pooled SLO goodput by policy (held-out)", unit: "rps", digits: 0, labelW: 170 });

    const contrasts = Object.entries(m6.pooled_adaptive_minus_policy_rps).map(([p, v]) => ({
      label: policyLabel(p), mean: v.mean, lower: v.lower_95, upper: v.upper_95,
    }));
    intervalChart($("#m6-contrast"), contrasts, { title: "Adaptive − comparator (95% paired interval)", unit: "rps", digits: 1, labelW: 170 });

    const scen = Object.entries(m6.scenario_adaptive_minus_fixed_rps).map(([s, v]) => ({
      label: s, mean: v.mean, lower: v.lower_95, upper: v.upper_95,
    }));
    intervalChart($("#m6-scenario"), scen, { title: "Adaptive − fixed-weight by scenario", unit: "rps", digits: 1, labelW: 160 });

    // per_class_attainment_pct is keyed class -> policy -> {mean,...}
    const cls = m6.per_class_attainment_pct;
    const classNames = Object.keys(cls);
    groupedBarChart($("#m6-class"), classNames.map(capitalize), [
      { name: "Adaptive", color: policyColor("adaptive"), values: classNames.map((c) => cls[c].adaptive.mean) },
      { name: "Tuned fixed-weight", color: policyColor("fixed-weight"), values: classNames.map((c) => cls[c]["fixed-weight"].mean) },
    ], { title: "Per-class SLO attainment (%)", unit: "%", digits: 1, max: 100 });

    const pf = m6.primary_adaptive_minus_fixed_rps;
    $("#m6-caption").innerHTML = `Primary contrast: adaptive − tuned fixed-weight = <strong>${pf.mean.toFixed(1)} rps</strong> [${pf.lower_95.toFixed(1)}, ${pf.upper_95.toFixed(1)}] over ${pf.n_seeds} held-out seeds. Negative means adaptive lost. Intervals left of zero (red) favor the comparator; right of zero (green) favor adaptive. This is the honest study outcome — the heuristic adaptive policy did not beat a tuned fixed-weight baseline in this simulation.`;
  }

  // ---- M9 ----
  function initM9() {
    const render = () => {
      const scenario = $("#m9-delay").value || "immediate-metadata";
      const rows = m9.summaries.filter((s) => s.scenario === scenario);
      const data = rows.map((s) => ({
        label: policyLabel(s.policy),
        mean: s.goodput_loss_requests_per_s.mean,
        lower: s.goodput_loss_requests_per_s.lower_95,
        upper: s.goodput_loss_requests_per_s.upper_95,
      }));
      intervalChart($("#m9-loss"), data, { title: `Goodput loss under crash — ${scenario}`, unit: "rps", digits: 1, labelW: 180 });
      $("#m9-caption").innerHTML = `Goodput loss = control − outage in SLO-passing requests/s (positive = the crash hurt). ${m9.pairs} paired crash/control replays. Max-prefix is the visible outlier: ignoring load, a crash sheds its concentrated queue, so its "loss" can be near zero or negative — a sign of a pathological placement, not resilience. Arrival rate ${m9.config_summary.arrival_rate_rps} rps, outage ${(m9.config_summary.outage_duration_us / 1000).toFixed(0)} ms, discovery ${(m9.config_summary.detection_delay_us / 1000).toFixed(1)} ms.`;
    };
    $("#m9-delay").addEventListener("change", render);
    window.addEventListener("kvr-redraw", () => { if (isVisible("#results")) render(); });
    render();
  }

  return { load };
})();

function policyLabel(name) { return POLICY_INFO[name] ? POLICY_INFO[name].label : name; }
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ============================================================
// 5. ARCHITECTURE
// ============================================================
(function architecture() {
  const diagram = $("#arch-diagram");
  ARCH_NODES.forEach((node, i) => {
    const el = document.createElement("button");
    el.className = "arch-node";
    el.type = "button";
    el.id = "arch-" + node.id;
    el.setAttribute("aria-pressed", "false");
    el.innerHTML = `<h4>${i + 1}. ${node.title}</h4><p>${node.short}</p>`;
    el.addEventListener("click", () => select(node.id));
    diagram.appendChild(el);
    if (i < ARCH_NODES.length - 1) {
      const arrow = document.createElement("div");
      arrow.className = "arch-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↓";
      diagram.appendChild(arrow);
    }
  });
  function select(id) {
    const node = ARCH_NODES.find((n) => n.id === id);
    $$(".arch-node").forEach((n) => { n.classList.remove("selected"); n.setAttribute("aria-pressed", "false"); });
    const btn = $("#arch-" + id);
    btn.classList.add("selected"); btn.setAttribute("aria-pressed", "true");
    $("#arch-detail-title").textContent = node.title;
    $("#arch-detail-body").innerHTML =
      `<p>${node.body}</p><div class="tradeoff"><strong>Trade-off.</strong> ${node.tradeoff}</div>`;
  }
  select(ARCH_NODES[0].id);
})();

// ============================================================
// 6. DEPTH
// ============================================================
(function depth() {
  const grid = $("#depth-grid");
  DEPTH_CARDS.forEach((card) => {
    const el = document.createElement("article");
    el.className = "depth-card";
    el.innerHTML = `<h3>${card.title}</h3><ul>${card.items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
    grid.appendChild(el);
  });
  $("#repro-code").textContent = REPRO_COMMANDS;
})();

// ---------------- boot ----------------
Results.load().catch((err) => {
  console.error("Failed to load measured results:", err);
  const banner = document.querySelector(".measured-banner");
  if (banner) banner.innerHTML = '<span class="pill pill-measured">Measured</span> Result data could not be loaded. Serve the folder over HTTP (see the Technical depth section).';
});
Comparison.run();
