// Architecture & mathematical foundations, including a live embedding projection
// of the real two-tower item vectors (PCA computed in Python, exported as xy).

import { el, clear, fmt, scatter } from "../ui.js";

export function renderArchitecture(root, ds) {
  clear(root);
  root.append(
    el("div", { class: "section-head" }, [
      el("h2", { text: "Architecture & mathematical foundations" }),
      el("p", { class: "muted", text: "How features become embeddings, how retrieval and ranking score candidates, and how re-ranking trades relevance against diversity." }),
    ]),
  );

  // Pipeline diagram (inline SVG, no CDN)
  const diagram = el("div", { class: "card" });
  diagram.append(el("h3", { text: "Cascade pipeline" }));
  diagram.innerHTML += pipelineSvg();
  root.append(diagram);

  // Two-tower math
  mathCard(root, "Two-tower retrieval",
    [
      "Two independent encoders map users and items into a shared 32-dim space. The user tower concatenates a learned user embedding (32), four point-in-time numeric features, and the mean-pooled embeddings of the user's recent positive history (32), then applies Linear(68→64) → ReLU → Linear(64→32).",
      "The item tower concatenates a learned item embedding (32) with two static features (normalized upload age, age-known flag) and applies Linear(34→64) → ReLU → Linear(64→32).",
      "With cosine similarity both outputs are L2-normalized, so the score is sᵤᵢ = ẑᵤ · ẑᵢ. Retrieval returns the top-k items by this dot product — exactly what this page computes live.",
    ],
    [
      ["Similarity", "s(u,i) = ⟨ zᵤ / ‖zᵤ‖ , zᵢ / ‖zᵢ‖ ⟩"],
      ["In-batch softmax loss", "ℒ = −log softmaxⱼ( s(u, j) / τ )  over valid candidates, positive = target"],
      ["BPR (softplus) loss", "ℒ = mean_neg softplus( s(u,neg) − s(u,pos) )"],
    ],
    "Leakage is prevented in the in-batch mask: items first seen after the query, and the user's own prior positives (within the label lag), are removed from the negative set.");

  mathCard(root, "Baselines & factorization",
    [
      "Popularity scores an item by its summed training-positive weight. Time-decayed popularity weights each event by 2^(−age_days / half_life).",
      "Item–item CF builds a binary user×item matrix and scores a candidate by its mean cosine similarity to the user's distinct positive items.",
    ],
    [
      ["Decayed popularity", "w(e) = 2^(−Δdays(e) / h)"],
      ["Item cosine", "sim(i,j) = c(i,j) / √( f(i)·f(j) )"],
      ["CF affinity", "a(i) = (1/|H|) Σ_{h∈H} sim(i,h)"],
    ]);

  mathCard(root, "MMR re-ranking",
    [
      "Maximal Marginal Relevance greedily builds the list, trading normalized relevance against similarity to already-chosen items. λ = 1 is pure relevance; λ = 0 is pure diversity. This page runs the exact algorithm from the repository.",
    ],
    [
      ["Utility", "u(i) = ( s(i) − s_min ) / ( s_max − s_min )"],
      ["Redundancy", "r(i) = max_{c∈chosen} (1 + cos(i,c)) / 2"],
      ["MMR pick", "argmaxᵢ [ λ·u(i) − (1−λ)·r(i) ]"],
      ["Exposure novelty", "nov(i) = log₂( Σ(cnt+1) / (cntᵢ+1) )"],
    ]);

  // Live embedding projection
  const embCard = el("section", { class: "card" });
  embCard.append(
    el("h3", { text: "Learned item embedding space (live)" }),
    el("p", { class: "muted", html: `2D PCA of all ${ds.items.length.toLocaleString()} real two-tower item vectors. Colour by category; point size by training popularity. This is the actual exported embedding matrix, projected in Python and plotted here.` }),
  );
  const controls = el("div", { class: "emb-controls" });
  const colorBy = el("select", { class: "control", "aria-label": "Colour by", onChange: (e) => draw(e.target.value) });
  ["category", "popularity"].forEach((c) => colorBy.append(el("option", { value: c, text: `colour by ${c}` })));
  controls.append(field("Colour", colorBy));
  embCard.append(controls);
  const plot = el("div", { class: "emb-plot" });
  const tip = el("div", { class: "emb-tip", text: "Hover a point for item details." });
  embCard.append(plot, tip);
  root.append(embCard);

  // Build a stable category color map
  const cats = [...new Set(ds.items.map((i) => i.cat))];
  const palette = cats.map((_, idx) => `hsl(${(idx * 47) % 360} 65% 55%)`);
  const catColor = new Map(cats.map((c, idx) => [c, palette[idx]]));

  function draw(mode) {
    const points = ds.items.map((it) => ({
      x: it.xy[0],
      y: it.xy[1],
      id: it.id,
      r: 2 + Math.sqrt(it.popn) * 5,
      color: mode === "popularity"
        ? `hsl(${210 - it.popn * 160} 80% ${35 + it.popn * 30}%)`
        : catColor.get(it.cat),
      opacity: 0.6,
    }));
    const { svg } = scatter(plot, points, { height: 460, ariaLabel: "Item embedding PCA scatter" });
    svg.addEventListener("mousemove", (e) => {
      const t = e.target;
      if (t.tagName === "circle") {
        const id = Number(t.getAttribute("data-id"));
        const it = ds.idToItem.get(id);
        if (it) tip.textContent = `#${it.id} · ${it.cat} · ${it.dur} · popularity ${fmt(it.popn, 3)}`;
      }
    });
  }
  draw("category");
}

function mathCard(root, title, paras, formulas, footnote) {
  const card = el("section", { class: "card math-card" });
  card.append(el("h3", { text: title }));
  paras.forEach((p) => card.append(el("p", { text: p })));
  const list = el("div", { class: "formulas" });
  formulas.forEach(([name, f]) =>
    list.append(el("div", { class: "formula" }, [el("span", { class: "formula-name", text: name }), el("code", { text: f })])));
  card.append(list);
  if (footnote) card.append(el("p", { class: "note", text: footnote }));
  root.append(card);
}

function field(label, control) {
  return el("div", { class: "field" }, [el("label", { text: label }), control]);
}

function pipelineSvg() {
  const stages = ["Context", "Retrieval", "Ranking", "Re-ranking", "Final"];
  const subs = ["user + history", "two-tower + FAISS", "LightGBM / LambdaMART", "MMR diversity", "top-k"];
  const w = 980, h = 130, bw = 160, gap = (w - stages.length * bw) / (stages.length - 1);
  let out = `<svg viewBox="0 0 ${w} ${h}" class="pipeline" role="img" aria-label="Cascade pipeline diagram">`;
  stages.forEach((s, i) => {
    const x = i * (bw + gap);
    out += `<rect x="${x}" y="30" width="${bw}" height="60" rx="10" class="pipe-box"/>`;
    out += `<text x="${x + bw / 2}" y="56" text-anchor="middle" class="pipe-title">${s}</text>`;
    out += `<text x="${x + bw / 2}" y="76" text-anchor="middle" class="pipe-sub">${subs[i]}</text>`;
    if (i < stages.length - 1) {
      const ax = x + bw, ax2 = x + bw + gap;
      out += `<line x1="${ax}" y1="60" x2="${ax2}" y2="60" class="pipe-arrow"/>`;
      out += `<polygon points="${ax2},60 ${ax2 - 8},55 ${ax2 - 8},65" class="pipe-arrow-head"/>`;
    }
  });
  out += `</svg>`;
  return out;
}
