import { el, clear, badge, callout, emptyState, fmtMs, fmtNum } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderReplay(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Agent execution replay" }),
      el("p", {
        text:
          "Step through genuine recorded agent runs node by node. Play, pause, step and adjust speed; click any node to " +
          "inspect its inputs, decisions, latency and token usage as recorded.",
      }),
    ])
  );

  if (isMissing(data.executionTraces)) {
    wrap.appendChild(emptyState("Execution traces unavailable", "data/execution-traces.json is missing."));
    return wrap;
  }

  const traces = data.executionTraces.traces;
  wrap.appendChild(
    callout(
      data.executionTraces.note ||
        "Traces are sanitized genuine runs exported from committed project artifacts.",
      "warn"
    )
  );

  // Trace selector
  const selRow = el("div", { style: "margin-bottom:14px" }, [
    el("label", { class: "field", for: "trace-select", text: "Recorded trace" }),
  ]);
  const select = el("select", { id: "trace-select" });
  traces.forEach((t) => select.appendChild(el("option", { value: t.id, text: t.title })));
  selRow.appendChild(select);
  wrap.appendChild(selRow);

  const layout = el("div", { class: "replay-layout" });
  const graphCard = el("div", { class: "card" });
  const inspectCard = el("div", { class: "card node-inspector" });
  layout.append(graphCard, inspectCard);
  wrap.appendChild(layout);

  const player = { timer: null, idx: -1, speed: 1, playing: false };

  function load(traceId) {
    const trace = traces.find((t) => t.id === traceId) || traces[0];
    stop();
    player.idx = -1;
    renderGraph(trace);
    renderInspector(trace, null);
  }

  function renderGraph(trace) {
    clear(graphCard);
    // Header
    graphCard.appendChild(
      el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px" }, [
        badge(trace.answer_status, trace.answer_status),
        el("span", { class: "faint", style: "font-size:12px", text: trace.source }),
      ])
    );
    if (trace.query) graphCard.appendChild(el("p", { class: "muted", style: "margin:0 0 12px;font-size:13px", text: `Query: ${trace.query}` }));

    // Controls
    const controls = el("div", { class: "controls" });
    const playBtn = el("button", { class: "btn primary", id: "play-btn" }, "▶ Play");
    const stepBtn = el("button", { class: "btn" }, "⏭ Step");
    const resetBtn = el("button", { class: "btn" }, "⟲ Reset");
    const speedSel = el("select", { id: "speed", style: "width:auto" });
    [["0.5", "0.5×"], ["1", "1×"], ["2", "2×"], ["4", "4×"]].forEach(([v, l]) =>
      speedSel.appendChild(el("option", { value: v, text: l, selected: v === "1" ? "selected" : null }))
    );
    controls.append(
      playBtn, stepBtn, resetBtn,
      el("span", { class: "speed-ctl" }, ["Speed", speedSel])
    );
    graphCard.appendChild(controls);

    // Graph flow
    const flow = el("div", { class: "graph-flow", id: "flow" });
    trace.nodes.forEach((node, i) => {
      if (i > 0) flow.appendChild(el("div", { class: "gconn", dataset: { conn: String(i) } }));
      const g = el("div", { class: "gnode pending", dataset: { idx: String(i) }, tabindex: "0", role: "button" }, [
        el("span", { class: "gidx", text: String(i + 1) }),
        el("span", { class: "gname", text: prettyNode(node.node) }),
        el("span", { class: "glat", text: node.latency_ms != null ? fmtMs(node.latency_ms) : "" }),
      ]);
      const sel = () => { setActive(trace, i); };
      g.addEventListener("click", sel);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel(); } });
      flow.appendChild(g);
    });
    graphCard.appendChild(flow);

    // Summary usage
    graphCard.appendChild(usageSummary(trace));

    // Wire controls
    playBtn.addEventListener("click", () => (player.playing ? pause() : play(trace)));
    stepBtn.addEventListener("click", () => step(trace));
    resetBtn.addEventListener("click", () => reset(trace));
    speedSel.addEventListener("change", (e) => {
      player.speed = parseFloat(e.target.value);
      if (player.playing) { pause(); play(trace); }
    });
  }

  function setActive(trace, i) {
    player.idx = i;
    const flow = graphCard.querySelector("#flow");
    flow.querySelectorAll(".gnode").forEach((n) => {
      const idx = parseInt(n.dataset.idx, 10);
      n.classList.toggle("active", idx === i);
      n.classList.toggle("done", idx < i);
      n.classList.toggle("pending", idx > i);
    });
    flow.querySelectorAll(".gconn").forEach((c) => {
      c.classList.toggle("done", parseInt(c.dataset.conn, 10) <= i);
    });
    renderInspector(trace, i);
  }

  function step(trace) {
    if (player.idx < trace.nodes.length - 1) setActive(trace, player.idx + 1);
    else pause();
  }

  function play(trace) {
    player.playing = true;
    graphCard.querySelector("#play-btn").textContent = "⏸ Pause";
    if (player.idx >= trace.nodes.length - 1) player.idx = -1;
    const base = 850;
    player.timer = setInterval(() => {
      if (player.idx >= trace.nodes.length - 1) { pause(); return; }
      step(trace);
    }, base / player.speed);
  }

  function pause() {
    player.playing = false;
    clearInterval(player.timer);
    const btn = graphCard.querySelector("#play-btn");
    if (btn) btn.textContent = "▶ Play";
  }

  function stop() { pause(); }

  function reset(trace) {
    pause();
    player.idx = -1;
    const flow = graphCard.querySelector("#flow");
    if (flow) {
      flow.querySelectorAll(".gnode").forEach((n) => { n.classList.remove("active", "done"); n.classList.add("pending"); });
      flow.querySelectorAll(".gconn").forEach((c) => c.classList.remove("done"));
    }
    renderInspector(trace, null);
  }

  function renderInspector(trace, i) {
    clear(inspectCard);
    inspectCard.appendChild(el("h3", { class: "sub", text: "Node inspector" }));
    if (i == null) {
      inspectCard.appendChild(el("p", { class: "muted", text: "Press Play or click a node to inspect its recorded I/O." }));
      // decision summary
      if (trace.decision) inspectCard.appendChild(decisionBlock(trace.decision));
      return;
    }
    const node = trace.nodes[i];
    inspectCard.appendChild(
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px" }, [
        el("strong", { style: "font-size:15px", text: prettyNode(node.node) }),
        el("span", { class: "mono faint", text: `#${i + 1}/${trace.nodes.length}` }),
      ])
    );
    if (node.latency_ms != null) {
      inspectCard.appendChild(el("p", { class: "mono", style: "margin:6px 0", text: `latency: ${fmtMs(node.latency_ms)}` }));
    }
    const io = node.io || {};
    const dl = el("dl", { class: "kv" });
    for (const [k, v] of Object.entries(io)) {
      if (k === "summary") continue;
      dl.append(el("dt", { text: k }), el("dd", { text: String(v) }));
    }
    if (io.summary) inspectCard.appendChild(el("p", { class: "muted", style: "margin:8px 0", text: io.summary }));
    if (dl.childNodes.length) inspectCard.appendChild(dl);
    if (!io.summary && !dl.childNodes.length) {
      inspectCard.appendChild(el("p", { class: "faint", text: "No per-node I/O was recorded for this stage." }));
    }
  }

  function decisionBlock(d) {
    const dl = el("dl", { class: "kv", style: "margin-top:12px" });
    for (const [k, v] of Object.entries(d)) {
      if (v == null) continue;
      dl.append(el("dt", { text: k }), el("dd", { text: String(v) }));
    }
    return el("div", {}, [el("h3", { class: "sub", style: "margin-top:16px", text: "Routing decision" }), dl]);
  }

  function usageSummary(trace) {
    const u = trace.usage || {};
    const box = el("div", { style: "margin-top:16px" });
    box.appendChild(el("h3", { class: "sub", text: "Recorded usage" }));
    const items = [
      ["steps", u.steps], ["retrieval calls", u.retrieval_calls], ["model calls", u.model_calls],
      ["tool calls", u.tool_calls],
      ["input tokens (reported)", u.reported_input_tokens],
      ["output tokens (reported)", u.reported_output_tokens],
      ["input charged", u.input_tokens_charged], ["elapsed", u.elapsed_ms != null ? fmtMs(u.elapsed_ms) : null],
    ].filter(([, v]) => v != null);
    const grid = el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px" });
    for (const [k, v] of items) {
      grid.appendChild(
        el("div", { class: "card", style: "padding:9px 11px" }, [
          el("div", { class: "mono", style: "font-size:15px;color:var(--accent)", text: String(v) }),
          el("div", { class: "faint", style: "font-size:11px", text: k }),
        ])
      );
    }
    box.appendChild(grid);
    if (trace.budget_limit) {
      box.appendChild(el("p", { class: "muted", style: "margin-top:8px;font-size:12px", text: `Budget limit hit: ${trace.budget_limit}` }));
    }
    return box;
  }

  select.addEventListener("change", (e) => load(e.target.value));

  // Honor cross-view navigation request
  const preselect = sessionStorage.getItem("replay-select");
  if (preselect && traces.some((t) => t.id === preselect)) {
    select.value = preselect;
    sessionStorage.removeItem("replay-select");
  }
  load(select.value);

  return wrap;
}

function prettyNode(name) {
  const map = {
    validate_input: "Validate input",
    classify_query: "Classify query",
    select_route: "Select route",
    retrieve: "Retrieve",
    rerank: "Rerank",
    assess_evidence: "Assess evidence",
    build_context: "Build context",
    generate: "Generate",
    verify_citations: "Verify citations",
    execute_tool: "Execute MCP tool",
    validate_output: "Validate output",
    abstain: "Abstain",
  };
  return map[name] || name;
}
