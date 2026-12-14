// Engineering decisions: scalability, model selection, evaluation methodology,
// limitations, reproducibility, and an honest live-vs-precomputed breakdown.

import { el, clear } from "../ui.js";

export function renderEngineering(root, ds) {
  clear(root);
  root.append(
    el("div", { class: "section-head" }, [
      el("h2", { text: "Engineering decisions" }),
      el("p", { class: "muted", text: "The trade-offs behind the system, how the showcase relates to the real pipeline, and how to reproduce the numbers." }),
    ]),
  );

  // Live vs precomputed — the honesty panel
  const honesty = el("section", { class: "card" });
  honesty.append(el("h3", { text: "What is live vs. precomputed in this showcase" }));
  const table = el("table", { class: "data-table" });
  table.append(el("thead", {}, el("tr", {}, [th("Capability"), th("Status"), th("Source of truth")])));
  const tb = el("tbody");
  [
    ["Two-tower retrieval scoring", "live", "Exact float32 cosine of the trained item embeddings against real per-user query vectors — identical math to FAISS Flat."],
    ["MMR re-ranking", "live", "Line-for-line port of src/readams/reranking/mmr.py, run on the real embeddings."],
    ["Popularity baseline", "live", "Real training-positive counts exported per item."],
    ["Intra-list diversity / coverage", "live", "Computed in-browser from the real embeddings and category metadata."],
    ["Per-user query vectors", "precomputed", "Output of the trained PyTorch user encoder (encoder not shipped to the browser)."],
    ["LightGBM ranking stage", "precomputed", "Measured effect shown via real study metrics and traces; the funnel's live ranking uses cosine order (labelled)."],
    ["Evaluation metrics", "precomputed", "docs/portfolio/evidence.json, pinned by SHA-256 from frozen Python runs."],
    ["Cascade latency / stage choices", "precomputed", "Real adaptive trace records from the frozen offline study (serial CPU replay)."],
  ].forEach(([cap, status, src]) => {
    tb.append(el("tr", {}, [
      td(cap),
      el("td", {}, el("span", { class: `pill ${status === "live" ? "ok" : "approx"}`, text: status })),
      td(src),
    ]));
  });
  table.append(tb);
  honesty.append(table);
  root.append(honesty);

  info(root, "Scalability", [
    "Retrieval breadth and stage widths are set per request via Fast/Balanced/Quality profiles (100/300/1000 retrieve). The adaptive controller admits a profile from measured stage costs, queue time, in-flight load and the retrieval score margin.",
    "The offline latency figures come from serial in-process replay; the HTTP figures add a bounded admission queue, two inference slots and loopback transport. Off-host latency and multi-process capacity are not measured.",
    "The catalogue here is ~7.1k items — small enough that exact Flat search is competitive. HNSW helps at shallow depth but reverses at k=1,000 on this catalogue.",
  ]);

  info(root, "Model selection & evaluation methodology", [
    "The two-tower checkpoint is selected on standard-validation NDCG@10, then evaluated on both exposure regimes after reload.",
    "The offline study freezes its comparator (Fast) and settings in a hash-bound plan before the test split is read, avoiding test-set tuning.",
    "Point-in-time discipline throughout: histories read strictly before the query time, a label lag models feedback delay, and candidate eligibility is frozen at query time to prevent leakage.",
    "Metrics are reported conditional on logged support, with paired user-cluster intervals — not as universal accuracy claims.",
  ]);

  info(root, "Limitations", [
    "KuaiRand-Pure has incomplete histories and no verified slate identifiers; user–surface–day groups approximate requests.",
    "The early training catalogue caps what retrieval can recover. Full-catalogue NDCG is very small because most observed positives fall outside the eligible pool.",
    "The showcase does not retrain online. Feedback controls re-score and re-rank the existing fixed model; they do not update any weights.",
    "There is one tower seed and one training strategy in the full run. Development ablations vary more but on smaller support.",
  ]);

  // Reproducibility commands
  const repro = el("section", { class: "card" });
  repro.append(el("h3", { text: "Reproduce" }));
  repro.append(el("p", { class: "muted", text: "From the repository root, with uv installed and the KuaiRand-Pure archive prepared:" }));
  [
    ["Prepare data", "uv run --locked readams prepare --config configs/kuairand-pure.toml --data-dir data/raw/KuaiRand-Pure/data --output-dir data/prepared/pure"],
    ["Train the two-tower retriever", "uv run --locked --extra torch-cpu readams two-tower --bundle data/prepared/pure --output-dir data/experiments/pure-two-tower"],
    ["Run the frozen offline study", "uv run --locked --extra ranking --extra faiss --extra torch-cpu readams offline-study --phase validation ..."],
    ["Export the showcase data", "uv run --locked --extra torch-cpu python scripts/export_showcase.py --tower-run data/experiments/m4-full-mean-inbatch-42 --bundle data/prepared/pure --study data/experiments/m9-full-study --evidence docs/portfolio/evidence.json --out showcase/data"],
    ["Rebuild the portfolio evidence", "uv run --locked python scripts/build_portfolio.py --output-dir /tmp/readams-portfolio"],
  ].forEach(([label, cmd]) => {
    repro.append(el("div", { class: "cmd" }, [
      el("div", { class: "cmd-label", text: label }),
      el("pre", {}, el("code", { text: cmd })),
    ]));
  });
  root.append(repro);
}

function info(root, title, items) {
  const card = el("section", { class: "card" });
  card.append(el("h3", { text: title }));
  const ul = el("ul", { class: "bullets" });
  items.forEach((t) => ul.append(el("li", { text: t })));
  card.append(ul);
  root.append(card);
}
function th(t) { return el("th", { text: t }); }
function td(t) { return el("td", { text: t }); }
