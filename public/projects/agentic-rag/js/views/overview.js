import { el, badge, callout, emptyState, provenanceTag } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderOverview(data) {
  const ps = data.projectStatus;
  const wrap = el("div");

  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Evaluation-Driven Agentic RAG System" }),
      el("p", {
        text:
          "An interactive, browser-only showcase of a bounded agentic RAG pipeline: LangGraph orchestration, " +
          "hybrid retrieval, cross-encoder reranking, MCP tools, evidence guardrails and offline evaluation.",
      }),
    ])
  );

  wrap.appendChild(
    callout(
      "<strong>This is a recorded-execution replay.</strong> The chatbot interface replays genuine runs captured " +
        "from the Python pipeline; it does <em>not</em> perform live LLM inference in your browser. " +
        "The BM25 playground and chunking tool run real computations in JavaScript. Every data point is tagged with its " +
        "provenance (<span class='provenance-tag actual'>ACTUAL</span> / <span class='provenance-tag synthetic'>SYNTHETIC</span>).",
      "warn"
    )
  );

  if (isMissing(ps)) {
    wrap.appendChild(emptyState("Project status unavailable", "data/project-status.json could not be loaded."));
    return wrap;
  }

  // Research question
  wrap.appendChild(
    el("div", { class: "card", style: "margin-bottom:16px" }, [
      el("h3", { class: "sub", text: "Research question" }),
      el("p", { style: "margin:0;font-size:16px", text: ps.research_question }),
    ])
  );

  // Milestone progress
  const complete = ps.milestones.filter((m) => m.status === "complete").length;
  const planned = ps.milestones.filter((m) => m.status === "planned").length;
  const stats = el("div", { class: "grid grid-4", style: "margin-bottom:16px" }, [
    statTile(`${complete}/${ps.milestones.length}`, "Milestones complete"),
    statTile(String(ps.test_summary?.cpu_tests_passed ?? "—"), "CPU tests passing"),
    statTile(String(data.documents?.total_corpus_chunks ?? "—"), "Corpus chunks (6 docs)"),
    statTile(String(planned), "Milestones planned"),
  ]);
  wrap.appendChild(stats);

  // Capability matrix
  const capCard = el("div", { class: "card", style: "margin-bottom:16px" });
  capCard.appendChild(el("h2", { class: "section-title", text: "Capability status" }));
  capCard.appendChild(
    el("p", { class: "muted", style: "margin-top:0;font-size:13px",
      text: "Each capability is classified as implemented, partial or planned, mapped to its milestone." })
  );
  const table = el("table", { class: "tbl" });
  table.appendChild(
    el("thead", {}, el("tr", {}, [
      el("th", { text: "Capability" }),
      el("th", { text: "Status" }),
      el("th", { text: "Milestone" }),
      el("th", { text: "Detail" }),
    ]))
  );
  const tbody = el("tbody");
  for (const c of ps.capabilities) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, el("strong", { text: c.name })),
        el("td", {}, badge(c.status, c.status)),
        el("td", { class: "mono", text: c.milestone }),
        el("td", { class: "muted", style: "font-size:12.5px", text: c.detail }),
      ])
    );
  }
  table.appendChild(tbody);
  capCard.appendChild(table);
  wrap.appendChild(capCard);

  // Milestone timeline
  const mCard = el("div", { class: "card" });
  mCard.appendChild(el("h2", { class: "section-title", text: "Milestones" }));
  const timeline = el("div", { class: "grid", style: "gap:6px" });
  for (const m of ps.milestones) {
    timeline.appendChild(
      el("div", { style: "display:flex;align-items:center;gap:12px;padding:6px 0;border-bottom:1px solid var(--border-soft)" }, [
        el("span", { class: "mono", style: "width:42px;color:var(--text-faint)", text: m.id }),
        badge(m.status, m.status),
        el("span", { text: m.label }),
      ])
    );
  }
  mCard.appendChild(timeline);
  mCard.appendChild(
    el("p", { class: "faint", style: "margin-bottom:0;margin-top:12px;font-size:12px;display:flex;gap:8px;align-items:center" }, [
      "Source: PROGRESS.md / PLANS.md",
      provenanceTag("actual"),
    ])
  );
  wrap.appendChild(mCard);

  return wrap;
}

function statTile(num, lbl) {
  return el("div", { class: "card stat" }, [
    el("div", { class: "num", text: num }),
    el("div", { class: "lbl", text: lbl }),
  ]);
}
