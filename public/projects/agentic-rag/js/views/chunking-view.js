import { el, clear, callout, emptyState } from "../ui.js";
import { chunk, STRATEGIES } from "../chunking.js";

export async function renderChunking(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Document chunking playground" }),
      el("p", {
        text:
          "Run the project's chunking strategies live in the browser over a genuine document excerpt. Compare how fixed, " +
          "recursive, token-aware and heading-aware windows split text at different sizes and overlaps.",
      }),
    ])
  );

  const chunks = data.documents?.chunks || [];
  // Build sample documents by concatenating genuine excerpts per source.
  const docs = buildSampleDocs(chunks);
  if (!docs.length) {
    wrap.appendChild(emptyState("No sample text", "documents.json has no chunks to chunk."));
    return wrap;
  }

  wrap.appendChild(
    callout(
      "This is a faithful browser re-implementation of ingestion/chunking.py concepts (offsets are zero-based Unicode " +
        "character ranges, exclusive end). The authoritative chunker runs in Python over the full catalog; here it " +
        "operates on genuine redistributed excerpts."
    )
  );

  const controls = el("div", { class: "card", style: "margin-bottom:16px" });
  const grid = el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;align-items:end" });

  const docSel = el("select", { id: "chk-doc" });
  docs.forEach((d, i) => docSel.appendChild(el("option", { value: String(i), text: d.title })));

  const stratSel = el("select", { id: "chk-strat" });
  STRATEGIES.forEach((s) => stratSel.appendChild(el("option", { value: s.id, text: s.label })));
  stratSel.value = "recursive";

  const sizeVal = el("span", { class: "mono", text: "700" });
  const size = el("input", { type: "range", min: "200", max: "1500", step: "50", value: "700" });
  const sizeWrap = el("div", {}, [labelWith("Chunk size (chars)", sizeVal), size]);

  const overlapVal = el("span", { class: "mono", text: "100" });
  const overlap = el("input", { type: "range", min: "0", max: "300", step: "20", value: "100" });
  const overlapWrap = el("div", {}, [labelWith("Overlap (chars)", overlapVal), overlap]);

  grid.append(
    el("div", {}, [el("label", { class: "field", text: "Document" }), docSel]),
    el("div", {}, [el("label", { class: "field", text: "Strategy" }), stratSel]),
    sizeWrap, overlapWrap
  );
  controls.appendChild(grid);
  controls.appendChild(el("p", { class: "faint", id: "strat-note", style: "margin:10px 0 0;font-size:12px" }));
  wrap.appendChild(controls);

  const stats = el("div", { class: "grid grid-4", style: "margin-bottom:14px" });
  wrap.appendChild(stats);

  const out = el("div", { id: "chunk-out" });
  wrap.appendChild(out);

  function run() {
    sizeVal.textContent = size.value;
    overlapVal.textContent = overlap.value;
    const doc = docs[parseInt(docSel.value, 10)] || docs[0];
    const strat = stratSel.value || "recursive";
    const note = controls.querySelector("#strat-note");
    const stratDef = STRATEGIES.find((s) => s.id === strat) || STRATEGIES[1];
    if (note) note.textContent = stratDef.note;
    const sizeN = parseInt(size.value, 10) || 700;
    const overlapN = Number.isFinite(parseInt(overlap.value, 10)) ? parseInt(overlap.value, 10) : 100;
    const pieces = chunk(doc.text, { strategy: strat, size: sizeN, overlap: overlapN });

    clear(stats);
    const lens = pieces.map((p) => p.end - p.start);
    const avg = lens.length ? Math.round(lens.reduce((a, c) => a + c, 0) / lens.length) : 0;
    const oversized = pieces.filter((p) => p.oversized).length;
    tile(stats, String(pieces.length), "Chunks produced");
    tile(stats, String(avg), "Avg chunk length");
    tile(stats, String(doc.text.length), "Document chars");
    tile(stats, String(oversized), "Oversized (code-protected)");

    clear(out);
    const palette = ["var(--accent)", "var(--accent-2)", "var(--warn)", "var(--info)"];
    pieces.forEach((p, i) => {
      const color = palette[i % palette.length];
      const card = el("div", { class: "card", style: `margin-bottom:10px;border-left:3px solid ${color}` });
      card.appendChild(
        el("div", { style: "display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px" }, [
          el("strong", { text: `Chunk ${i + 1}${p.heading ? " — " + p.heading : ""}` }),
          el("span", { class: "mono faint", text: `chars ${p.start}–${p.end} (${p.end - p.start})${p.oversized ? " · oversized" : ""}` }),
        ])
      );
      card.appendChild(el("div", { class: "doc-snippet", style: "max-height:140px", text: p.text }));
      out.appendChild(card);
    });
    if (!pieces.length) out.appendChild(emptyState("No chunks", "Adjust size/overlap."));
  }

  [docSel, stratSel].forEach((n) => n.addEventListener("change", run));
  [size, overlap].forEach((n) => n.addEventListener("input", run));
  run();
  return wrap;
}

function buildSampleDocs(chunks) {
  const bySource = {};
  for (const c of chunks) {
    (bySource[c.source] ||= { title: c.title, source: c.source, parts: [] }).parts.push(c);
  }
  return Object.values(bySource).map((d) => {
    const parts = d.parts.sort((a, b) => a.char_start - b.char_start);
    // Deduplicate overlapping excerpts by joining unique text blocks.
    const seen = new Set();
    const blocks = [];
    for (const p of parts) {
      const key = p.text.slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key);
      blocks.push(p.text.trim());
    }
    return { title: d.title, source: d.source, text: blocks.join("\n\n") };
  });
}

function labelWith(text, valueNode) {
  const l = el("label", { class: "field" }, [text + ": ", valueNode]);
  return l;
}

function tile(container, num, lbl) {
  container.appendChild(
    el("div", { class: "card stat" }, [el("div", { class: "num", text: num }), el("div", { class: "lbl", text: lbl })])
  );
}
