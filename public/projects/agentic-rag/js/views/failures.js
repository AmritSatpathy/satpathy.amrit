import { el, clear, badge, callout, emptyState } from "../ui.js";
import { isMissing } from "../data.js";

const CATEGORY_LABELS = {
  insufficient_evidence_abstention: "Insufficient-evidence abstention",
  guardrail_budget: "Budget guardrail",
  guardrail_tool_validation: "Tool argument validation",
  guardrail_routing: "Routing guardrail",
  evaluation_limitation: "Evaluation limitation",
};

export async function renderFailures(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Failure analysis & guardrails" }),
      el("p", {
        text:
          "Recorded abstentions, guardrail decisions, tool rejections and measured evaluation limitations. The system " +
          "prefers to abstain rather than emit an unsupported answer; these are the cases where it does.",
      }),
    ])
  );

  if (isMissing(data.failureCases)) {
    wrap.appendChild(emptyState("Failure cases unavailable", "data/failure-cases.json is missing."));
    return wrap;
  }

  const cases = data.failureCases.cases || [];
  wrap.appendChild(callout(data.failureCases.note || "", ""));

  // Group by category
  const byCat = {};
  for (const c of cases) (byCat[c.category] ||= []).push(c);

  // Summary tiles
  const stats = el("div", { class: "grid grid-4", style: "margin-bottom:16px" });
  tile(stats, String(cases.length), "Recorded failure cases");
  tile(stats, String(cases.filter((c) => c.outcome === "abstained").length), "Abstentions");
  tile(stats, String(cases.filter((c) => c.category.startsWith("guardrail")).length), "Guardrail decisions");
  tile(stats, String(Object.keys(byCat).length), "Categories");
  wrap.appendChild(stats);

  for (const [cat, list] of Object.entries(byCat)) {
    const card = el("div", { class: "card", style: "margin-bottom:16px" });
    card.appendChild(el("h2", { class: "section-title", text: `${CATEGORY_LABELS[cat] || cat} (${list.length})` }));
    for (const c of list) {
      const item = el("div", { style: "border-bottom:1px solid var(--border-soft);padding:10px 0" });
      item.appendChild(
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:5px" }, [
          badge(c.outcome, c.outcome === "abstained" ? "abstained" : c.outcome === "rejected" ? "rejected" : "planned"),
          el("span", { class: "mono faint", style: "font-size:12px", text: c.reason || "" }),
        ])
      );
      item.appendChild(el("div", { style: "font-size:13.5px;margin-bottom:4px" }, [el("strong", { text: "Query: " }), el("span", { text: c.query })]));
      item.appendChild(el("p", { class: "muted", style: "margin:0;font-size:12.5px", text: c.explanation }));
      if (c.retrieved_sources?.length) {
        item.appendChild(el("p", { class: "faint", style: "margin:4px 0 0;font-size:11.5px", text: `Retrieved: ${c.retrieved_sources.join(", ")}` }));
      }
      item.appendChild(el("p", { class: "faint", style: "margin:4px 0 0;font-size:11px", text: `Source: ${c.source}` }));
      card.appendChild(item);
    }
    wrap.appendChild(card);
  }

  // Limitations
  wrap.appendChild(
    el("div", { class: "card" }, [
      el("h2", { class: "section-title", text: "Known limitations" }),
      el("ul", { class: "muted", style: "margin:0;padding-left:20px;font-size:13px;line-height:1.8" }, [
        li("Evaluation is a pilot on 40 development examples; labels are unreviewed and held-out splits are unscored."),
        li("The local RAGAS judge (SmolLM2-135M) gives partial metric coverage and underrates faithfulness vs human raters."),
        li("The development answer set uses a deterministic extractive mock generator, which abstains often; a stronger generator is expected to raise answer coverage."),
        li("Document-level retrieval reaches a 1.00 ceiling on the small fixture; richer corpora are needed for discrimination."),
        li("Observability/cost (M10) and FastAPI serving (M11) are designed but not yet implemented."),
        li("Cross-encoder reranking adds ~1s CPU latency and did not improve Hit@k on the small set; it remains opt-in."),
      ]),
    ])
  );

  return wrap;
}

function tile(container, num, lbl) {
  container.appendChild(el("div", { class: "card stat" }, [el("div", { class: "num", text: num }), el("div", { class: "lbl", text: lbl })]));
}
function li(text) { return el("li", { text }); }
