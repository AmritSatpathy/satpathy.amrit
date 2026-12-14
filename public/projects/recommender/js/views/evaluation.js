// Model evaluation dashboard. Every number here is read from the pinned portfolio
// evidence (docs/portfolio/evidence.json), which is generated from frozen Python
// run reports with recorded SHA-256 provenance. Nothing is recomputed or faked.

import { el, clear, fmt, pct, groupedBars, frontier } from "../ui.js";

const ACCENT = "var(--accent)";
const ACCENT2 = "var(--accent-2)";
const MUTE = "var(--bar-mute)";

export function renderEvaluation(root, ds) {
  clear(root);
  const ev = ds.evaluation;
  if (!ev) {
    root.append(el("p", { class: "muted", text: "Evaluation evidence failed to load." }));
    return;
  }

  root.append(
    el("div", { class: "section-head" }, [
      el("h2", { text: "Evaluation dashboard" }),
      el("p", { class: "muted", html: "Genuine offline results from the frozen study, FAISS benchmark, ranking/diversity sweeps and HTTP load test. Provenance is pinned by SHA-256 in the source repository." }),
    ]),
  );

  // Provenance strip
  const prov = el("div", { class: "prov-strip" });
  Object.entries(ev.sources || {}).forEach(([name, s]) => {
    prov.append(el("span", { class: "prov-chip", title: s.sha256 }, `${name}: ${s.sha256.slice(0, 8)}…`));
  });
  root.append(el("details", { class: "prov" }, [el("summary", { text: "Data provenance (pinned SHA-256)" }), prov]));

  // --- Ranking metrics ------------------------------------------------------
  section(root, "Retrieval vs. ranking (mixed exposure-supported windows)",
    "NDCG@10 of retrieval order, pointwise LightGBM and LambdaMART on the same matched windows. Higher is better.",
    (body) => {
      const cats = ev.ranking_rows.map((r) => `${r.regime} (${r.mixed_windows} windows)`);
      const chart = el("div");
      groupedBars(chart, cats, [
        { label: "Retrieval", color: MUTE, values: ev.ranking_rows.map((r) => ({ value: r.ndcg.retrieval })) },
        { label: "Pointwise", color: ACCENT, values: ev.ranking_rows.map((r) => ({ value: r.ndcg.pointwise })) },
        { label: "LambdaMART", color: ACCENT2, values: ev.ranking_rows.map((r) => ({ value: r.ndcg.lambdamart })) },
      ], { ariaLabel: "Ranking NDCG@10 by model and regime", format: (v) => fmt(v, 4) });
      body.append(legend([["Retrieval", MUTE], ["Pointwise", ACCENT], ["LambdaMART", ACCENT2]]), chart);
      body.append(el("p", { class: "note", html: "Positive inclusion (fraction of observed positives retained by retrieval): " + ev.ranking_rows.map((r) => `${r.regime} ${pct(r.observed_positive_inclusion)}`).join(", ") + ". Metrics are descriptive and conditional on logged support." }));
    });

  // --- Offline frozen study -------------------------------------------------
  section(root, "Frozen offline study: adaptive vs. fixed Fast",
    `Paired user-cluster 95% intervals across workload seeds ${ (ev.offline_seeds||[]).join(", ") }. Latency is serial in-process p95. The Δ interval reaching 0 means no reliable difference.`,
    (body) => {
      const table = el("table", { class: "data-table" });
      table.append(el("thead", {}, el("tr", {}, [
        th("Regime"), th("Budget"), th("Fixed NDCG@10"), th("Adaptive NDCG@10"), th("Δ [95% interval]"), th("Fixed p95"), th("Adaptive p95"),
      ])));
      const tb = el("tbody");
      ev.offline_rows.forEach((r) => {
        const d = r.quality_delta;
        const cls = d.interval_95[0] > 0 ? "pos" : d.interval_95[1] < 0 ? "neg" : "flat";
        tb.append(el("tr", {}, [
          td(r.regime), td(`${r.budget_ms} ms`),
          td(fmt(r.fixed_ndcg, 5)), td(fmt(r.adaptive_ndcg, 5)),
          el("td", { class: cls }, `${signed(d.delta)} [${signed(d.interval_95[0])}, ${signed(d.interval_95[1])}]`),
          td(fmt(r.fixed_p95_ms, 2)), td(fmt(r.adaptive_p95_ms, 2)),
        ]));
      });
      table.append(tb);
      body.append(table);

      // Frontier plots
      const fr = el("div", { class: "frontier-grid" });
      ["standard", "random"].forEach((regime) => {
        const pts = ev.offline_frontiers[regime];
        const box = el("div", { class: "card frontier-card" });
        box.append(el("h4", { text: `${regime} exposures` }));
        const chart = el("div");
        const points = Object.entries(pts.points).map(([key, p]) => ({
          x: p.latency_p95_ms,
          y: p.ndcg_at_10,
          label: key,
          color: key.includes("adaptive") ? ACCENT : MUTE,
        }));
        frontier(chart, points, { yLabel: "NDCG@10", xLabel: "p95 latency (ms)" });
        box.append(chart);
        fr.append(box);
      });
      body.append(fr);
      body.append(el("p", { class: "note", text: "Fast was the validation-selected fixed comparator at every budget. On standard exposures, spending more compute did not improve quality under this rule; on randomized exposures adaptive showed a small positive point estimate at 16/32 ms." }));
    });

  // --- Stage ablation -------------------------------------------------------
  section(root, "Candidate-protocol ablation",
    "The same cascade scored under three candidate protocols. Catalogue = full HNSW recovery; logged mixed = observed exposures only; sampled = seeded unobserved alternatives. Compare rows within one protocol+regime.",
    (body) => {
      const table = el("table", { class: "data-table" });
      table.append(el("thead", {}, el("tr", {}, [
        th("Protocol"), th("Regime"), th("Windows"), th("Retrieval"), th("Pointwise"), th("MMR"),
      ])));
      const tb = el("tbody");
      ev.stage_rows.forEach((r) => {
        tb.append(el("tr", {}, [
          td(r.protocol.replace(/_/g, " ")), td(r.regime), td(r.windows),
          td(fmt(r.ndcg.retrieval_only, 4)), td(fmt(r.ndcg.pointwise, 4)), td(fmt(r.ndcg.mmr, 4)),
        ]));
      });
      table.append(tb);
      body.append(table);
      body.append(el("p", { class: "note", text: "Pointwise scoring helped the logged-mixed estimates but lowered the full-catalogue estimates — a reason to keep catalogue recovery in model selection." }));
    });

  // --- FAISS ANN ------------------------------------------------------------
  section(root, "Approximate nearest-neighbour search (FAISS)",
    `${ev.ann_items.toLocaleString()} item vectors, one search thread, query batches of 32. Recall is recovery of exact neighbours; latency is the search batch p95.`,
    (body) => {
      const table = el("table", { class: "data-table" });
      table.append(el("thead", {}, el("tr", {}, [th("k"), th("Index"), th("efSearch"), th("Exact-neighbour recall"), th("Batch p95 (ms)")])));
      const tb = el("tbody");
      ev.ann_rows.forEach((r) => {
        tb.append(el("tr", {}, [td(r.k), td(r.algorithm.toUpperCase()), td(r.ef_search ?? "—"), td(pct(r.recall_at_k, 2)), td(fmt(r.batch_p95_ms, 3))]));
      });
      table.append(tb);
      body.append(table);
      body.append(el("p", { class: "note", text: "At k=10 the faster HNSW setting traded a little recall for lower latency; at k=1,000 even high-effort HNSW was slower than exact Flat. The right index depends on depth and batch size." }));
    });

  // --- Diversity sweep ------------------------------------------------------
  section(root, "Diversity re-ranking sweep (MMR @3)",
    "MMR at relevance weight 0.25 vs. the unchanged ranked list. Intra-list diversity rises modestly with little NDCG@3 change.",
    (body) => {
      const cats = ["standard", "random"];
      const ranked = cats.map((r) => ev.diversity_rows.find((d) => d.regime === r && d.arm === "ranked"));
      const mmr = cats.map((r) => ev.diversity_rows.find((d) => d.regime === r && d.arm === "mmr_0.25"));
      const divChart = el("div");
      groupedBars(divChart, cats, [
        { label: "Ranked", color: MUTE, values: ranked.map((d) => ({ value: d.intra_list_diversity })) },
        { label: "MMR 0.25", color: ACCENT2, values: mmr.map((d) => ({ value: d.intra_list_diversity })) },
      ], { ariaLabel: "Intra-list diversity by arm", format: (v) => fmt(v, 4), max: 0.1 });
      body.append(el("h4", { text: "Intra-list diversity@3" }), legend([["Ranked", MUTE], ["MMR 0.25", ACCENT2]]), divChart);
      const table = el("table", { class: "data-table" });
      table.append(el("thead", {}, el("tr", {}, [th("Regime"), th("Arm"), th("NDCG@3"), th("Diversity@3")])));
      const tb = el("tbody");
      ev.diversity_rows.forEach((d) => tb.append(el("tr", {}, [td(d.regime), td(d.arm), td(fmt(d.ndcg, 5)), td(fmt(d.intra_list_diversity, 5))])));
      table.append(tb);
      body.append(table);
    });

  // --- HTTP load ------------------------------------------------------------
  section(root, "HTTP load (16 ms closed-loop)",
    `Single Uvicorn process, 2 inference slots, bounded queue. Peak RSS ${fmt(ev.http_peak_mib, 1)} MiB. Deadline misses use client round-trip time.`,
    (body) => {
      const cats = ev.http_rows.map((r) => `c=${r.concurrency} · ${r.mode}`);
      const rttChart = el("div");
      groupedBars(rttChart, cats, [
        { label: "RTT p95 (ms)", color: ACCENT, values: ev.http_rows.map((r) => ({ value: r.http_roundtrip_ms.p95 })) },
      ], { ariaLabel: "HTTP p95 round-trip", format: (v) => fmt(v, 1) });
      body.append(el("h4", { text: "Round-trip p95 by concurrency and mode" }), rttChart);

      const table = el("table", { class: "data-table" });
      table.append(el("thead", {}, el("tr", {}, [th("Concurrency"), th("Mode"), th("RTT p50/p95/p99"), th("Queue p95"), th("Success req/s"), th("Deadline misses")])));
      const tb = el("tbody");
      ev.http_rows.forEach((r) => {
        tb.append(el("tr", {}, [
          td(r.concurrency), td(r.mode),
          td(`${fmt(r.http_roundtrip_ms.p50, 1)} / ${fmt(r.http_roundtrip_ms.p95, 1)} / ${fmt(r.http_roundtrip_ms.p99, 1)}`),
          td(fmt(r.server_queue_ms.p95, 2)), td(fmt(r.successful_rps, 1)), td(pct(r.http_miss_rate)),
        ]));
      });
      table.append(tb);
      body.append(table);

      const runs = ev.http_runs || {};
      const summary = el("div", { class: "http-runs" });
      Object.entries(runs).forEach(([name, r]) => {
        summary.append(el("div", { class: "http-run" }, [
          el("div", { class: "http-run-name", text: name }),
          el("div", { class: "muted small", text: `${r.scenarios} scenarios · ${r.requests} req · ${r.successes} 200 · ${r.rejections} 503 · ${r.misses} missed` }),
        ]));
      });
      body.append(summary);
      body.append(el("p", { class: "note", text: "At concurrency 4, adaptive improved p95 and throughput over Fast while both missed most 16 ms deadlines. Bounded admission limited queued work under overload. These are transport+compute measurements on a co-located client." }));
    });
}

// --- helpers ---------------------------------------------------------------
function section(root, title, desc, build) {
  const card = el("section", { class: "card eval-card" });
  card.append(el("h3", { text: title }), el("p", { class: "muted", text: desc }));
  const body = el("div", { class: "eval-body" });
  card.append(body);
  build(body);
  root.append(card);
}
function legend(entries) {
  return el("div", { class: "legend" }, entries.map(([label, color]) =>
    el("span", { class: "legend-item" }, [el("span", { class: "legend-swatch", style: `background:${color}` }), label])));
}
function signed(n) { return (n >= 0 ? "+" : "") + Number(n).toFixed(5); }
function th(t) { return el("th", { text: t }); }
function td(t) { return el("td", { text: t }); }
