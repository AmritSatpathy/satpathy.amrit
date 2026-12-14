import { el, clear, badge, callout, emptyState, fmtNum, highlightTerms } from "../ui.js";
import { isMissing } from "../data.js";
import { buildIndex, search, tokenize, validateAgainstReference } from "../bm25.js";

export async function renderPlayground(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "BM25 retrieval playground" }),
      el("p", {
        text:
          "Live BM25 lexical retrieval running in your browser over the redistributed chunk corpus. Enter any query, " +
          "adjust top-K, and inspect scores, matched terms and highlighted passages. This is real computation, not a replay.",
      }),
    ])
  );

  if (isMissing(data.documents)) {
    wrap.appendChild(emptyState("Corpus unavailable", "data/documents.json is missing."));
    return wrap;
  }

  const chunks = data.documents.chunks || [];
  if (!chunks.length) {
    wrap.appendChild(emptyState("Empty corpus", "No redistributable chunks were bundled."));
    return wrap;
  }

  const index = buildIndex(chunks, { k1: 1.2, b: 0.75 });

  wrap.appendChild(
    callout(
      `Live browser-side <strong>lexical</strong> BM25 (k1=1.2, b=0.75) over <strong>${chunks.length}</strong> genuine chunk ` +
        `excerpts (MIT / PostgreSQL / CC BY 4.0). Dense retrieval and reranking need models that are not shipped to the browser; ` +
        `those appear as <strong>precomputed</strong> results in the Retrieval Comparison tab.`
    )
  );

  // Validation banner against Python reference
  if (!isMissing(data.retrievalResults)) {
    wrap.appendChild(validationBanner(index, data.retrievalResults));
  }

  // Controls
  const controls = el("div", { class: "card", style: "margin-bottom:16px" });
  const grid = el("div", { style: "display:grid;grid-template-columns:1fr auto auto;gap:14px;align-items:end" });
  const queryInput = el("input", { type: "search", id: "bm25-q", placeholder: "e.g. How does response_model filter output fields?", value: "How does a FastAPI response model filter output fields?" });
  const topkWrap = el("div", { style: "min-width:160px" }, [
    el("label", { class: "field", for: "bm25-k", text: "Top-K: " }),
  ]);
  const topkVal = el("span", { class: "mono", text: "5" });
  topkWrap.querySelector("label").appendChild(topkVal);
  const topk = el("input", { type: "range", id: "bm25-k", min: "1", max: "15", value: "5" });
  topkWrap.appendChild(topk);
  const runBtn = el("button", { class: "btn primary" }, "Search");
  grid.append(
    el("div", {}, [el("label", { class: "field", for: "bm25-q", text: "Query" }), queryInput]),
    topkWrap,
    runBtn
  );
  controls.appendChild(grid);

  // Example queries
  const exRow = el("div", { class: "chips", style: "margin-top:12px" });
  const examples = (data.retrievalResults?.cases || []).slice(0, 8);
  examples.forEach((c) => {
    const chip = el("button", { class: "chip", text: truncate(c.query, 46), title: c.query });
    chip.addEventListener("click", () => { queryInput.value = c.query; run(); });
    exRow.appendChild(chip);
  });
  if (examples.length) controls.appendChild(exRow);
  wrap.appendChild(controls);

  const results = el("div", { id: "bm25-results" });
  wrap.appendChild(results);

  function run() {
    topkVal.textContent = topk.value;
    const q = (queryInput.value || "").trim();
    clear(results);
    if (!q) { results.appendChild(emptyState("Enter a query", "Type a question to run BM25 retrieval.")); return; }
    const t0 = performance.now();
    const { queryTerms, hits } = search(index, q, { topK: parseInt(topk.value, 10) || 5 });
    const dt = performance.now() - t0;

    results.appendChild(
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px" }, [
        el("div", { class: "muted", text: `${hits.length} result(s) · computed in ${dt.toFixed(2)} ms` }),
        el("div", {}, [
          el("span", { class: "faint", style: "font-size:12px;margin-right:6px", text: "query terms:" }),
          ...queryTerms.map((t) => el("span", { class: "term-chip", text: t })),
        ]),
      ])
    );

    if (!hits.length) {
      results.appendChild(emptyState("No lexical matches", "No chunk shares a term with your query. Try different wording."));
      return;
    }

    const maxScore = hits[0].score || 1;
    hits.forEach((h, i) => results.appendChild(resultCard(h, i, maxScore)));
  }

  function resultCard(hit, rank, maxScore) {
    const doc = hit.doc;
    const card = el("div", { class: "card", style: "margin-bottom:12px" });
    card.appendChild(
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
        el("div", { style: "display:flex;gap:8px;align-items:center" }, [
          el("span", { class: "mono", style: "color:var(--text-faint)", text: `#${rank + 1}` }),
          el("strong", { text: doc.title }),
          badge(doc.domain, "planned"),
        ]),
        el("div", { class: "mono", style: "color:var(--accent);font-size:15px", text: fmtNum(hit.score, 4) }),
      ])
    );
    // score bar
    const bar = el("div", { class: "bar-track", style: "margin:8px 0" }, el("div", { class: "bar-fill", style: `width:${(hit.score / maxScore) * 100}%` }));
    card.appendChild(bar);

    // metadata
    card.appendChild(
      el("div", { class: "faint", style: "font-size:12px;margin-bottom:8px" },
        `${doc.source} · v${doc.version} · ${doc.license} · chars ${doc.char_start}–${doc.char_end} · ${hit.doc_len} tokens`)
    );

    // matched terms
    const terms = Object.entries(hit.matched_terms).sort((a, b) => b[1] - a[1]);
    const tchips = el("div", { style: "margin-bottom:8px" });
    terms.forEach(([t, s]) => tchips.appendChild(el("span", { class: "term-chip", title: `contribution ${s.toFixed(4)}`, text: `${t} (${s.toFixed(2)})` })));
    card.appendChild(tchips);

    // highlighted snippet
    const matchedTerms = Object.keys(hit.matched_terms);
    card.appendChild(el("div", { class: "doc-snippet", html: highlightTerms(doc.text, matchedTerms) }));
    return card;
  }

  runBtn.addEventListener("click", run);
  queryInput.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  topk.addEventListener("input", () => { topkVal.textContent = topk.value; run(); });

  run();
  return wrap;
}

function validationBanner(index, retrieval) {
  const cases = retrieval.cases || [];
  let worst = 0;
  let failed = 0;
  for (const c of cases) {
    const v = validateAgainstReference(index, c);
    worst = Math.max(worst, v.maxDelta);
    if (!v.ok) failed++;
  }
  const ok = failed === 0;
  const div = el("div", { class: `validate-note ${ok ? "ok" : "bad"}` });
  div.innerHTML = ok
    ? `✓ Browser BM25 validated against the Python reference across ${cases.length} queries ` +
      `(max score Δ = ${worst.toExponential(2)}). The JavaScript engine reproduces the project's scoring.`
    : `⚠ ${failed}/${cases.length} queries diverged from the Python reference (max Δ = ${worst.toExponential(2)}). ` +
      `This indicates a tokenizer or formula mismatch to investigate.`;
  return div;
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
