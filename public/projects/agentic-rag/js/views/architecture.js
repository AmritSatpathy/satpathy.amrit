import { el, clear, badge, callout, emptyState } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderArchitecture(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Architecture & technical report" }),
      el("p", {
        text:
          "Component map of the pipeline with per-node implementation status. Click any component to read its role, " +
          "design choice and milestone. Below: design trade-offs, failure handling, scalability and reproducibility.",
      }),
    ])
  );

  if (isMissing(data.architecture)) {
    wrap.appendChild(emptyState("Architecture unavailable", "data/architecture.json is missing."));
    return wrap;
  }
  const a = data.architecture;

  // Data-flow legend
  wrap.appendChild(
    el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px" }, [
      badge("implemented", "implemented"), badge("partial", "partial"), badge("planned", "planned"),
    ])
  );

  const layout = el("div", { class: "split" });
  const left = el("div");
  const right = el("div", { class: "card node-inspector" });
  layout.append(left, right);
  wrap.appendChild(layout);

  // Group nodes
  const byGroup = {};
  for (const n of a.nodes) (byGroup[n.group] ||= []).push(n);
  const groupLabels = Object.fromEntries(a.groups.map((g) => [g.id, g.label]));

  const archGrid = el("div", { class: "arch-grid" });
  for (const [gid, nodes] of Object.entries(byGroup)) {
    const g = el("div", { class: "arch-group" });
    g.appendChild(el("div", { class: "gh", text: groupLabels[gid] || gid }));
    for (const n of nodes) {
      const node = el("div", { class: "arch-node", dataset: { id: n.id }, tabindex: "0", role: "button" }, [
        el("div", { class: "an-top" }, [
          el("span", { class: "an-label", text: n.label }),
          badge(n.status, n.status),
        ]),
        el("div", { class: "faint mono", style: "font-size:11px;margin-top:3px", text: n.milestone }),
      ]);
      const sel = () => {
        archGrid.querySelectorAll(".arch-node.active").forEach((x) => x.classList.remove("active"));
        node.classList.add("active");
        showNode(n);
      };
      node.addEventListener("click", sel);
      node.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel(); } });
      g.appendChild(node);
    }
    archGrid.appendChild(g);
  }
  left.appendChild(archGrid);

  function showNode(n) {
    clear(right);
    right.appendChild(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px" }, [
      el("strong", { style: "font-size:16px", text: n.label }), badge(n.status, n.status),
    ]));
    right.appendChild(el("p", { class: "faint", style: "margin:4px 0 10px;font-size:12px", text: `${groupLabels[n.group]} · ${n.milestone}` }));
    right.appendChild(el("p", { style: "margin:0;font-size:13.5px;line-height:1.6", text: n.detail }));

    // connections
    const ins = a.edges.filter((e) => e.to === n.id).map((e) => e.from);
    const outs = a.edges.filter((e) => e.from === n.id).map((e) => e.to);
    const labelOf = (id) => a.nodes.find((x) => x.id === id)?.label || id;
    if (ins.length) right.appendChild(connLine("Inputs from", ins.map(labelOf)));
    if (outs.length) right.appendChild(connLine("Feeds into", outs.map(labelOf)));
  }

  function connLine(label, items) {
    return el("div", { style: "margin-top:12px" }, [
      el("div", { class: "faint", style: "font-size:11px;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px", text: label }),
      el("div", { class: "chips" }, items.map((i) => el("span", { class: "chip", style: "cursor:default", text: i }))),
    ]);
  }

  right.appendChild(el("p", { class: "muted", text: "Select a component to see its role and connections." }));

  // --- Technical report ---
  wrap.appendChild(reportSection());

  return wrap;
}

function reportSection() {
  const sec = el("div", { style: "margin-top:20px" });
  sec.appendChild(el("h2", { class: "section-title", style: "font-size:17px", text: "Technical report" }));

  sec.appendChild(disclosure("Design choices & trade-offs", el("ul", { class: "muted", style: "padding-left:20px;line-height:1.8;font-size:13px" }, [
    liHtml("<strong>Qdrant for both dense and lexical.</strong> Native BM25 over the same payload avoids a second search system; all modes share chunk UUIDs and metadata filters."),
    liHtml("<strong>Reciprocal rank fusion for hybrid.</strong> RRF combines ordinal ranks, so it is robust to BM25 and cosine scores living on different scales."),
    liHtml("<strong>Bounded LangGraph.</strong> Every run has explicit step, retrieval-call, model-call, token and time budgets; budget exhaustion is a terminal, inspectable outcome rather than an error."),
    liHtml("<strong>Opt-in reranking and adaptive retrieval.</strong> CPU cross-encoder reranking costs ~1s/query and did not help on the small fixture, so it is off by default — a measured decision, not an assumption."),
    liHtml("<strong>Guardrails prefer abstention.</strong> Citation IDs are resolved to real excerpts and claims are checked against fitted evidence; unsupported claims trigger abstention."),
    liHtml("<strong>Local-first models.</strong> BGE-small (ONNX/CPU), MiniLM reranker and a small local LLM keep inference at $0 token-API cost and reproducible on constrained hardware."),
  ])));

  sec.appendChild(disclosure("Failure handling", el("ul", { class: "muted", style: "padding-left:20px;line-height:1.8;font-size:13px" }, [
    liHtml("Empty first-stage retrieval in adaptive modes triggers one guarded hybrid fallback."),
    liHtml("Reranker inference failure falls back to first-stage order instead of erroring."),
    liHtml("Invalid model routing decisions fall back to the deterministic policy."),
    liHtml("Tool requests are authorized locally, budget-capped, schema- and size-checked; free-text tool output is discarded."),
    liHtml("Insufficient evidence, ambiguous and unsupported queries, and exhausted budgets all terminate at an explicit abstain node."),
  ])));

  sec.appendChild(disclosure("Scalability considerations", el("ul", { class: "muted", style: "padding-left:20px;line-height:1.8;font-size:13px" }, [
    liHtml("The corpus catalog is SQLite with stable chunk IDs; Qdrant syncs only added/changed/removed points by payload hash."),
    liHtml("HNSW matched exact search (1.00 recall, 1.00 top-1 agreement) on the smoke corpus, so approximate search is viable as the corpus grows."),
    liHtml("Hybrid p95 is tens of milliseconds on CPU for this corpus; reranking is the dominant cost (~1s) and is opt-in."),
    liHtml("Serving (FastAPI, M11) will add admission control, timeouts and streaming; it is designed but not yet implemented."),
  ])));

  sec.appendChild(disclosure("Reproducibility", el("div", { class: "muted", style: "font-size:13px;line-height:1.7" }, [
    el("p", {}, "Experiments pin a corpus fingerprint, model revisions, uv lockfile hash, random seed (42) and the evaluation-split SHA-256s. Reports record hardware, Python/Qdrant versions and measured latencies. Held-out splits are frozen with no system scores."),
    el("p", { class: "mono", style: "font-size:11.5px" }, "corpus_fingerprint: 61212f07…b99962 · embedding: BAAI/bge-small-en-v1.5 · seed: 42 · Python 3.11.18 · Qdrant 1.20.3"),
    el("p", {}, "To regenerate this showcase's data from the Python project: run showcase/tools/build_data.py, then validate with showcase/tools/validate_data.py. See DATA_CONTRACT.md for the export schema."),
  ])));

  return sec;
}

function disclosure(title, body) {
  return el("details", { class: "disclosure" }, [
    el("summary", { text: title }),
    el("div", { class: "dbody" }, body),
  ]);
}
function liHtml(html) { return el("li", { html }); }
