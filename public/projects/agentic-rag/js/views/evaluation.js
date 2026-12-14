import { el, clear, badge, callout, emptyState, fmtNum, pct } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderEvaluation(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Evaluation & observability console" }),
      el("p", {
        text:
          "Genuine pilot evaluation results: retrieval recall, RAGAS metrics (with coverage caveats), abstention behavior, " +
          "token usage and clearly-labelled hypothetical cost estimates. Held-out splits carry no system scores.",
      }),
    ])
  );

  if (isMissing(data.evaluationResults)) {
    wrap.appendChild(emptyState("Evaluation results unavailable", "data/evaluation-results.json is missing."));
    return wrap;
  }
  const e = data.evaluationResults;

  wrap.appendChild(callout(e.note || "", "warn"));

  // Dataset banner
  wrap.appendChild(
    el("div", { class: "card", style: "margin-bottom:16px" }, [
      el("div", { style: "display:flex;gap:16px;flex-wrap:wrap;align-items:center" }, [
        el("div", {}, [el("div", { class: "faint", style: "font-size:11px", text: "DATASET" }), el("strong", { text: e.dataset.version })]),
        el("div", {}, [el("div", { class: "faint", style: "font-size:11px", text: "SPLITS" }),
          el("span", { text: `dev ${e.dataset.counts.development} · val ${e.dataset.counts.validation} · test ${e.dataset.counts.test}` })]),
        el("div", {}, [el("div", { class: "faint", style: "font-size:11px", text: "ANNOTATION" }), badge(e.dataset.annotation_status, "partial")]),
        el("div", {}, [el("div", { class: "faint", style: "font-size:11px", text: "SCORED SPLITS" }), el("span", { text: (e.dataset.splits_scored || []).join(", ") || "none" })]),
      ]),
    ])
  );

  // Retrieval recall
  const rr = e.retrieval_recall;
  const rrCard = el("div", { class: "card", style: "margin-bottom:16px" });
  rrCard.appendChild(el("h2", { class: "section-title" }, [`Retrieval recall@${rr.cutoff_k} (${rr.cases} cases) `, badge("actual", "actual")]));
  const rg = el("div", { class: "grid grid-3" });
  for (const m of ["bm25", "dense", "hybrid"]) {
    rg.appendChild(
      el("div", { class: "card", style: "padding:12px" }, [
        el("div", { style: "font-weight:700;margin-bottom:6px", text: m.toUpperCase() }),
        metricBar("Passage recall@5", rr.passage_recall_at_5[m]),
        metricBar("Document recall@5", rr.document_recall_at_5[m]),
      ])
    );
  }
  rrCard.appendChild(rg);
  wrap.appendChild(rrCard);

  // RAGAS metrics with coverage
  const rag = e.ragas;
  const ragCard = el("div", { class: "card", style: "margin-bottom:16px" });
  ragCard.appendChild(el("h2", { class: "section-title" }, [`RAGAS metrics (output cap ${rag.output_cap_tokens} tok) `, badge("partial", "partial")]));
  ragCard.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px",
    text: `RAGAS ${rag.ragas_version} · local judge ${rag.evaluator_model} · ${rag.transport}` }));
  const rtable = el("table", { class: "tbl" });
  rtable.appendChild(el("thead", {}, el("tr", {}, [
    el("th", { text: "Metric" }), el("th", { class: "num", text: "Mean" }),
    el("th", { class: "num", text: "Scored" }), el("th", { class: "num", text: "Coverage" }), el("th", { text: "Note" }),
  ])));
  const rtbody = el("tbody");
  for (const [name, m] of Object.entries(rag.metrics)) {
    const covOk = m.coverage >= 0.99;
    rtbody.appendChild(el("tr", {}, [
      el("td", {}, el("strong", { text: name.replace(/_/g, " ") })),
      el("td", { class: "num", text: m.mean == null ? "—" : fmtNum(m.mean, 3) }),
      el("td", { class: "num", text: `${m.scored}/${m.eligible}` }),
      el("td", { class: "num" }, [
        el("span", { style: `color:${covOk ? "var(--ok)" : m.coverage === 0 ? "var(--bad)" : "var(--warn)"}`, text: pct(m.coverage, 0) }),
      ]),
      el("td", { class: "faint", style: "font-size:12px", text: m.coverage === 0 ? "no valid judge output" : m.coverage < 1 ? "partial judge coverage" : "" }),
    ]));
  }
  rtable.appendChild(rtbody);
  ragCard.appendChild(rtable);
  ragCard.appendChild(el("p", { class: "muted", style: "font-size:12.5px;margin-bottom:0",
    text: "The 135M local judge frequently returned incomplete structured output; factual_correctness has 0% coverage. These are measured-with-caveats, not headline metrics. A stronger independently-evaluated judge is future work (M12)." }));
  wrap.appendChild(ragCard);

  // Human review comparison
  const hr = e.human_review;
  if (hr) {
    const hc = el("div", { class: "card", style: "margin-bottom:16px" });
    hc.appendChild(el("h2", { class: "section-title" }, [`Blind human review vs RAGAS (${hr.cases} cases) `, badge("actual", "actual")]));
    hc.appendChild(el("p", { class: "faint", style: "margin-top:0;font-size:12px", text: hr.mode }));
    const f = hr.faithfulness_cap512;
    hc.appendChild(el("div", { class: "grid grid-3" }, [
      tile(String(f.paired), "Faithfulness pairs"),
      tile(fmtNum(f.mean_absolute_difference, 2), "Mean abs. difference"),
      tile(fmtNum(f.mean_ragas_minus_human, 2), "RAGAS − human (faith.)"),
    ]));
    hc.appendChild(el("p", { class: "muted", style: "font-size:12.5px;margin-bottom:0",
      text: "On the paired faithfulness cases, the local RAGAS judge scored ~0.67 below the human rating (it underrates). Factual-correctness could not be paired (0 RAGAS scores). This flags evaluator calibration as a real limitation." }));
    wrap.appendChild(hc);
  }

  // Abstention / workflow
  const w = e.workflow;
  const wc = el("div", { class: "card", style: "margin-bottom:16px" });
  wc.appendChild(el("h2", { class: "section-title" }, [`Workflow & abstention (${w.cases} cases) `, badge("actual", "actual")]));
  wc.appendChild(el("div", { class: "grid grid-4" }, [
    tile(String(w.status_counts.answered), "Answered"),
    tile(String(w.status_counts.abstained), "Abstained"),
    tile(pct(w.answer_coverage, 0), "Answer coverage"),
    tile(pct(w.abstention_recall, 0), "Abstention recall"),
  ]));
  const lm = w.label_metrics;
  wc.appendChild(el("div", { class: "grid grid-4", style: "margin-top:12px" }, [
    tile(fmtNum(lm.citation_validity?.mean, 2), `Citation validity (${lm.citation_validity?.cases})`),
    tile(fmtNum(lm.known_citation_precision?.mean, 2), `Citation precision (${lm.known_citation_precision?.cases})`),
    tile(fmtNum(lm.tool_selected?.mean, 2), `Tool selected (${lm.tool_selected?.cases})`),
    tile(fmtNum(lm.tool_result_correct?.mean, 2), `Tool result correct (${lm.tool_result_correct?.cases})`),
  ]));
  wrap.appendChild(wc);

  // Cost
  const c = e.cost;
  const cc = el("div", { class: "card" });
  cc.appendChild(el("h2", { class: "section-title" }, [`Token usage & cost `, badge("partial", "partial")]));
  cc.appendChild(callout(c.note, "warn"));
  cc.appendChild(el("div", { class: "grid grid-3" }, [
    tile(`$${fmtNum(c.measured_local_usd, 2)}`, "Measured local token-API cost"),
    tile(String(c.measured_tokens_example.reported_input_tokens), "Measured input tokens (example)"),
    tile(String(c.measured_tokens_example.reported_output_tokens), "Measured output tokens (example)"),
  ]));
  cc.appendChild(el("h3", { class: "sub", style: "margin-top:16px", text: "Hypothetical provider cost per query (not incurred)" }));
  const costTable = el("table", { class: "tbl" });
  costTable.appendChild(el("thead", {}, el("tr", {}, [
    el("th", { text: "Provider" }), el("th", { text: "Rate date" }),
    el("th", { class: "num", text: "In $/1M" }), el("th", { class: "num", text: "Out $/1M" }), el("th", { class: "num", text: "Est. $/query" }),
  ])));
  const costBody = el("tbody");
  for (const est of c.hypothetical_provider_estimates_usd_per_query) {
    costBody.appendChild(el("tr", {}, [
      el("td", { text: est.provider }), el("td", { class: "mono faint", text: est.rate_date }),
      el("td", { class: "num", text: `$${est.input_rate_usd_per_1m}` }),
      el("td", { class: "num", text: `$${est.output_rate_usd_per_1m}` }),
      el("td", { class: "num", text: `$${est.estimated_usd.toFixed(6)}` }),
    ]));
  }
  costTable.appendChild(costBody);
  cc.appendChild(costTable);
  cc.appendChild(el("p", { class: "faint", style: "font-size:12px;margin-bottom:0",
    text: "Estimates = measured token counts × dated public list prices. They are hypothetical and were never charged; the pipeline ran locally at $0 token-API cost." }));
  wrap.appendChild(cc);

  return wrap;
}

function metricBar(label, value) {
  return el("div", { style: "margin-bottom:8px" }, [
    el("div", { style: "display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px" }, [
      el("span", { class: "muted", text: label }), el("span", { class: "mono", text: fmtNum(value, 3) }),
    ]),
    el("div", { class: "bar-track" }, el("div", { class: "bar-fill", style: `width:${(value || 0) * 100}%` })),
  ]);
}

function tile(num, lbl) {
  return el("div", { class: "card stat" }, [el("div", { class: "num", text: num }), el("div", { class: "lbl", text: lbl })]);
}
