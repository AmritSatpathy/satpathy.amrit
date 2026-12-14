import { el, clear, badge, callout, emptyState, fmtMs, fmtNum, pct } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderComparison(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Retrieval strategy comparison" }),
      el("p", {
        text:
          "Genuine exported experiments comparing BM25, dense, hybrid and hybrid+reranking. Latency and quality are " +
          "measured on CPU over the project's six-document corpus; these are precomputed results, not live runs.",
      }),
    ])
  );

  if (isMissing(data.benchmarkResults)) {
    wrap.appendChild(emptyState("Benchmarks unavailable", "data/benchmark-results.json is missing."));
    return wrap;
  }
  const b = data.benchmarkResults;

  wrap.appendChild(callout(b.note || "", "warn"));

  // --- Passage-level comparison (the informative signal) ---
  const passage = b.passage_level_comparison;
  const pcard = el("div", { class: "card", style: "margin-bottom:16px" });
  pcard.appendChild(el("h2", { class: "section-title" }, [
    `Passage-level retrieval @${passage.cutoff_k} (${passage.cases} evidence-labelled dev questions) `,
    badge("actual", "actual"),
  ]));
  pcard.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px", text: `Source: ${passage.source}` }));

  const modes = ["bm25", "dense", "hybrid"];
  const metrics = [
    ["passage_recall_at_5", "Passage recall@5", true],
    ["passage_ndcg_at_5", "Passage nDCG@5", true],
    ["passage_hit_at_5", "Passage hit@5", true],
    ["document_recall_at_5", "Document recall@5", true],
    ["retrieval_ms", "Warm p50 latency", false],
  ];
  const ptable = el("table", { class: "tbl" });
  ptable.appendChild(el("thead", {}, el("tr", {}, [
    el("th", { text: "Metric" }),
    ...modes.map((m) => el("th", { class: "num", text: m.toUpperCase() })),
  ])));
  const ptbody = el("tbody");
  for (const [key, label, isScore] of metrics) {
    const row = el("tr", {}, [el("td", {}, el("strong", { text: label }))]);
    const vals = modes.map((m) => {
      const s = passage.strategies[m];
      return isScore ? s[key] : s.retrieval_ms?.p50_ms;
    });
    const best = isScore ? Math.max(...vals) : Math.min(...vals.filter((v) => v != null));
    modes.forEach((m, i) => {
      const v = vals[i];
      const cell = el("td", { class: "num" });
      if (isScore) {
        cell.appendChild(el("span", { text: fmtNum(v, 3) }));
        if (v === best) cell.appendChild(el("span", { style: "color:var(--ok);margin-left:5px", text: "●" }));
      } else {
        cell.appendChild(el("span", { text: fmtMs(v) }));
        if (v === best) cell.appendChild(el("span", { style: "color:var(--ok);margin-left:5px", text: "●" }));
      }
      row.appendChild(cell);
    });
    ptbody.appendChild(row);
  }
  ptable.appendChild(ptbody);
  pcard.appendChild(ptable);
  pcard.appendChild(el("p", { class: "muted", style: "margin-bottom:0;font-size:12.5px",
    text: "● marks the best value per row. Dense leads passage recall; hybrid leads ranking (nDCG/MRR). BM25 is fastest." }));
  wrap.appendChild(pcard);

  // Per-category breakdown toggle
  const catCard = el("details", { class: "disclosure" }, [
    el("summary", { text: "Per-category passage recall breakdown" }),
  ]);
  const cbody = el("div", { class: "dbody" });
  const cats = Object.keys(passage.strategies.bm25.by_category || {});
  const ctable = el("table", { class: "tbl" });
  ctable.appendChild(el("thead", {}, el("tr", {}, [
    el("th", { text: "Category" }), el("th", { class: "num", text: "Cases" }),
    ...modes.map((m) => el("th", { class: "num", text: m.toUpperCase() })),
  ])));
  const ctbody = el("tbody");
  for (const cat of cats) {
    const row = el("tr", {}, [el("td", { text: cat }), el("td", { class: "num", text: String(passage.strategies.bm25.by_category[cat].cases) })]);
    modes.forEach((m) => {
      row.appendChild(el("td", { class: "num", text: fmtNum(passage.strategies[m].by_category[cat].passage_recall_at_5, 2) }));
    });
    ctbody.appendChild(row);
  }
  ctable.appendChild(ctbody);
  cbody.appendChild(ctable);
  catCard.appendChild(cbody);
  wrap.appendChild(catCard);

  // --- Latency chart (document-level) ---
  const doc = b.document_level_comparison;
  const latCard = el("div", { class: "card", style: "margin:16px 0" });
  latCard.appendChild(el("h2", { class: "section-title" }, [`Latency vs strategy (warm p95) `, badge("actual", "actual")]));
  latCard.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px", text: `Source: ${doc.source} · ${doc.query_count} queries · k=${doc.cutoff_k}` }));
  const maxLat = Math.max(...doc.strategies.map((s) => s.warm_latency_ms.p95_ms));
  for (const s of doc.strategies) {
    latCard.appendChild(latBar(s.strategy.toUpperCase(), s.warm_latency_ms.p95_ms, maxLat, `p50 ${fmtMs(s.warm_latency_ms.p50_ms)} · p95 ${fmtMs(s.warm_latency_ms.p95_ms)}`));
  }
  if (doc.ceiling_reached) {
    latCard.appendChild(el("p", { class: "muted", style: "font-size:12.5px;margin-bottom:0",
      text: "All three strategies reach 1.00 recall/MRR/nDCG on this small 15-question document-level fixture (ceiling reached), so latency is the main differentiator here. Passage-level metrics above are more discriminating." }));
  }
  wrap.appendChild(latCard);

  // --- Reranking comparison ---
  const rr = b.reranking_comparison;
  const rcard = el("div", { class: "card", style: "margin-bottom:16px" });
  rcard.appendChild(el("h2", { class: "section-title" }, [`Hybrid + cross-encoder reranking `, badge("actual", "actual")]));
  rcard.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px", text: `Source: ${rr.source} · ${rr.queries} queries · k=${rr.cutoff_k}` }));
  const rtable = el("table", { class: "tbl" });
  rtable.appendChild(el("thead", {}, el("tr", {}, [
    el("th", { text: "Arm" }),
    el("th", { class: "num", text: "Hit@k before" }), el("th", { class: "num", text: "Hit@k after" }),
    el("th", { class: "num", text: "MRR@k before" }), el("th", { class: "num", text: "MRR@k after" }),
    el("th", { class: "num", text: "Added rerank (p50)" }),
  ])));
  const rtbody = el("tbody");
  for (const [arm, v] of Object.entries(rr.arms)) {
    rtbody.appendChild(el("tr", {}, [
      el("td", {}, el("strong", { text: arm })),
      el("td", { class: "num", text: fmtNum(v.before_hit_at_k, 2) }),
      el("td", { class: "num", text: fmtNum(v.after_hit_at_k, 2) }),
      el("td", { class: "num", text: fmtNum(v.before_mrr_at_k, 3) }),
      el("td", { class: "num" }, [
        el("span", { text: fmtNum(v.after_mrr_at_k, 3) }),
        el("span", { style: `color:${v.after_mrr_at_k >= v.before_mrr_at_k ? "var(--ok)" : "var(--bad)"};margin-left:5px`,
          text: v.after_mrr_at_k >= v.before_mrr_at_k ? "▲" : "▼" }),
      ]),
      el("td", { class: "num", text: fmtMs(v.added_reranking_ms.p50_ms) }),
    ]));
  }
  rtable.appendChild(rtbody);
  rcard.appendChild(rtable);
  rcard.appendChild(el("p", { class: "muted", style: "font-size:12.5px;margin-bottom:0",
    text: "CPU MiniLM reranking raises mean MRR but slightly lowers Hit@k on this small set, at roughly +1s per query. It is opt-in. This is a measured trade-off, not a claimed improvement." }));
  wrap.appendChild(rcard);

  // --- Exact vs HNSW ---
  const dn = b.dense_exact_vs_hnsw;
  const dcard = el("div", { class: "card" });
  dcard.appendChild(el("h2", { class: "section-title" }, [`Dense: exact vs HNSW `, badge("actual", "actual")]));
  dcard.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px", text: `Source: ${dn.source}` }));
  dcard.appendChild(el("div", { class: "grid grid-4" }, [
    tile(pct(dn.mean_recall_vs_exact, 0), "Recall vs exact"),
    tile(pct(dn.top_one_agreement, 0), "Top-1 agreement"),
    tile(fmtMs(dn.exact_ms.p95_ms), "Exact p95"),
    tile(fmtMs(dn.hnsw_ms.p95_ms), "HNSW p95"),
  ]));
  wrap.appendChild(dcard);

  return wrap;
}

function latBar(label, value, max, sub) {
  return el("div", { style: "margin-bottom:12px" }, [
    el("div", { style: "display:flex;justify-content:space-between;font-size:13px;margin-bottom:3px" }, [
      el("strong", { text: label }), el("span", { class: "faint mono", text: sub }),
    ]),
    el("div", { class: "bar-track", style: "height:14px" }, el("div", { class: "bar-fill", style: `width:${(value / max) * 100}%` })),
  ]);
}

function tile(num, lbl) {
  return el("div", { class: "card stat" }, [el("div", { class: "num", text: num }), el("div", { class: "lbl", text: lbl })]);
}
