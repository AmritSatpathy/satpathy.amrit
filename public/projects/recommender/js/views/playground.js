// Personalized recommendation playground.
//
// Live, in-browser: two-tower cosine retrieval and MMR re-ranking run on the real
// exported embeddings every time a control changes. Strategy comparison lets the
// visitor see two-tower retrieval, popularity, and MMR-diversified lists side by
// side on the same user, with per-item "why recommended" explanations.

import { el, clear, fmt, pct } from "../ui.js";
import {
  retrieve,
  popularityRank,
  rerank,
  intraListDiversity,
  categoryCoverage,
} from "../engine.js";

const STRATEGIES = {
  two_tower: "Two-tower retrieval (live)",
  mmr: "Two-tower + MMR diversity (live)",
  popularity: "Popularity baseline (live)",
};

export function renderPlayground(root, ds) {
  clear(root);
  const totalCats = new Set(ds.items.map((i) => i.cat)).size;

  const state = {
    userIndex: 0,
    strategy: "two_tower",
    retrieveN: 300,
    returnK: 10,
    relevanceWeight: 0.75,
    popularityWeight: 0,
    categoryFilter: "all",
    durationFilter: "all",
    feedback: new Map(), // itemId -> +1 liked / -1 not interested
  };

  const categories = ["all", ...[...new Set(ds.items.map((i) => i.cat))].sort()];
  const durations = ["all", "<15s", "15-30s", "30-60s", "60s+"];

  // --- Layout ---------------------------------------------------------------
  const layout = el("div", { class: "pg-layout" });
  const sidebar = el("aside", { class: "pg-sidebar card" });
  const main = el("section", { class: "pg-main" });
  layout.append(sidebar, main);
  root.append(layout);

  // --- Sidebar: user picker + controls --------------------------------------
  sidebar.append(el("h3", { text: "User profile" }));
  const userSelect = el("select", {
    class: "control",
    "aria-label": "Select a representative user profile",
    onChange: (e) => {
      state.userIndex = Number(e.target.value);
      state.feedback.clear();
      update();
    },
  });
  ds.users.forEach((u) => {
    const depth = u.prior >= 50 ? "active" : u.prior >= 15 ? "regular" : "light";
    userSelect.append(
      el("option", { value: u.i, text: `User #${u.id} · ${depth} (${u.prior} prior views)` }),
    );
  });
  sidebar.append(userSelect);

  const histBox = el("div", { class: "pg-history" });
  sidebar.append(el("h4", { text: "Recent interaction history" }), histBox);

  sidebar.append(el("hr"));
  sidebar.append(el("h3", { text: "Strategy" }));
  const stratSelect = el("select", {
    class: "control",
    "aria-label": "Recommendation strategy",
    onChange: (e) => {
      state.strategy = e.target.value;
      update();
    },
  });
  Object.entries(STRATEGIES).forEach(([k, v]) =>
    stratSelect.append(el("option", { value: k, text: v })),
  );
  sidebar.append(stratSelect);

  // Sliders
  const controls = el("div", { class: "pg-controls" });
  sidebar.append(controls);

  const retrieveSlider = sliderRow(
    "Retrieved candidates",
    50,
    1000,
    50,
    state.retrieveN,
    (v) => {
      state.retrieveN = v;
      update();
    },
    "How many candidates the two-tower retriever pulls before ranking. Mirrors the Fast/Balanced/Quality profile widths (100/300/1000).",
  );
  const returnSlider = sliderRow(
    "Recommendations shown",
    5,
    30,
    1,
    state.returnK,
    (v) => {
      state.returnK = v;
      update();
    },
    "Size of the final returned list (k).",
  );
  const divSlider = sliderRow(
    "Relevance weight (MMR λ)",
    0,
    1,
    0.05,
    state.relevanceWeight,
    (v) => {
      state.relevanceWeight = v;
      update();
    },
    "MMR trade-off. 1 = pure relevance, 0 = pure diversity. Only active for the MMR strategy. This is the real relevance_weight from reranking/mmr.py.",
    (v) => v.toFixed(2),
  );
  const popSlider = sliderRow(
    "Popularity bias",
    -1,
    1,
    0.1,
    state.popularityWeight,
    (v) => {
      state.popularityWeight = v;
      update();
    },
    "Educational control (labelled): blends item rarity into the MMR utility term. Positive favours popular items, negative favours rare ones. Not a trained model parameter.",
    (v) => v.toFixed(1),
  );
  controls.append(retrieveSlider.row, returnSlider.row, divSlider.row, popSlider.row);

  // Filters
  sidebar.append(el("hr"));
  sidebar.append(el("h3", { text: "Filters" }));
  const catSelect = selectRow("Category", categories, (v) => {
    state.categoryFilter = v;
    update();
  });
  const durSelect = selectRow("Duration", durations, (v) => {
    state.durationFilter = v;
    update();
  });
  sidebar.append(catSelect, durSelect);

  // --- Main: metrics strip + results grid -----------------------------------
  const metricStrip = el("div", { class: "pg-metrics" });
  const resultHead = el("div", { class: "pg-result-head" });
  const grid = el("div", { class: "pg-grid" });
  main.append(resultHead, metricStrip, grid);

  function eligible(item) {
    if (state.categoryFilter !== "all" && item.cat !== state.categoryFilter) return false;
    if (state.durationFilter !== "all" && item.dur !== state.durationFilter) return false;
    if (state.feedback.get(item.id) === -1) return false; // "not interested" removes it
    return true;
  }

  function computeList() {
    const k = state.returnK;
    if (state.strategy === "popularity") {
      return { list: popularityRank(ds, k, eligible), retrieved: null };
    }
    const cands = retrieve(ds, state.userIndex, state.retrieveN, eligible);
    if (state.strategy === "two_tower") {
      return { list: cands.slice(0, k), retrieved: cands.length };
    }
    // MMR
    const reranked = rerank(ds, cands, {
      k,
      limit: Math.min(cands.length, state.retrieveN),
      relevanceWeight: state.relevanceWeight,
      popularityWeight: state.popularityWeight,
    });
    return { list: reranked, retrieved: cands.length };
  }

  function update() {
    // History
    clear(histBox);
    const user = ds.users[state.userIndex];
    if (!user.hist.length) {
      histBox.append(el("p", { class: "muted", text: "No mature positive history before the query time (cold-ish user)." }));
    }
    user.hist.forEach((row) => {
      const it = ds.items[row];
      if (!it) return;
      histBox.append(
        el("span", { class: "chip", title: `category ${it.cat} · ${it.dur}` }, `#${it.id} · ${it.cat}`),
      );
    });

    const { list, retrieved } = computeList();

    // Metrics strip (live, computed on the returned list)
    clear(metricStrip);
    const ild = intraListDiversity(ds, list);
    const cov = categoryCoverage(ds, list, totalCats);
    const avgPop = list.length
      ? list.reduce((a, c) => a + ds.items[c.i].popn, 0) / list.length
      : 0;
    metricStrip.append(
      metric("Returned", list.length),
      metric("Retrieved", retrieved == null ? "—" : retrieved),
      metric("Intra-list diversity", fmt(ild, 3), "mean pairwise embedding distance"),
      metric("Category coverage", pct(cov), "distinct categories / all categories"),
      metric("Avg. popularity", fmt(avgPop, 3), "normalized training popularity"),
    );

    clear(resultHead);
    resultHead.append(
      el("h2", { text: "Recommendations" }),
      el("span", { class: "badge live" }, "LIVE in-browser scoring"),
    );

    // Results grid
    clear(grid);
    list.forEach((c, rank) => grid.append(card(ds, c, rank, user, state, update)));
    if (!list.length) {
      grid.append(el("p", { class: "muted", text: "No items match the current filters." }));
    }
  }

  // Sync initial control values into widgets
  update();
}

function card(ds, c, rank, user, state, update) {
  const it = ds.items[c.i];
  const node = el("article", { class: "rec-card" });
  node.append(
    el("div", { class: "rec-rank", text: `#${rank + 1}` }),
    el("div", { class: "rec-thumb", "data-cat": it.cat }, el("span", { text: it.cat })),
  );
  const body = el("div", { class: "rec-body" });
  body.append(
    el("div", { class: "rec-title", text: `Video #${it.id}` }),
    el("div", { class: "rec-meta" }, [
      el("span", { class: "tag", text: it.cat }),
      el("span", { class: "tag", text: it.dur }),
      it.lr != null ? el("span", { class: "tag", text: `like ${pct(it.lr, 2)}` }) : null,
    ]),
  );
  // Why recommended
  const why = explain(ds, c, it, user, state);
  body.append(el("div", { class: "rec-why", html: why }));

  // Feedback controls
  const fb = el("div", { class: "rec-fb" });
  const liked = state.feedback.get(it.id) === 1;
  fb.append(
    el("button", {
      class: "fb-btn" + (liked ? " active" : ""),
      "aria-pressed": liked,
      onClick: () => {
        state.feedback.set(it.id, liked ? 0 : 1);
        update();
      },
    }, liked ? "★ Liked" : "☆ Like"),
    el("button", {
      class: "fb-btn ghost",
      title: "Remove this item from results",
      onClick: () => {
        state.feedback.set(it.id, -1);
        update();
      },
    }, "Not interested"),
  );
  body.append(fb);
  node.append(body);
  node.append(el("div", { class: "rec-score" }, [
    el("div", { class: "score-num", text: fmt(c.score, 3) }),
    el("div", { class: "score-lbl", text: state.strategy === "popularity" ? "pop. weight" : "cosine score" }),
  ]));
  return node;
}

function explain(ds, c, it, user, state) {
  if (state.strategy === "popularity") {
    return `Ranked by <b>training popularity</b>: ${fmt(it.pop, 0)} positive interactions in the training window (normalized ${fmt(it.popn, 3)}).`;
  }
  // Nearest history item by cosine (real embeddings) for a concrete reason.
  let bestRow = -1;
  let bestSim = -Infinity;
  const dim = ds.dim;
  const target = ds.itemEmb.subarray(c.i * dim, c.i * dim + dim);
  for (const h of user.hist) {
    const hv = ds.itemEmb.subarray(h * dim, h * dim + dim);
    let dot = 0, na = 0, nb = 0;
    for (let d = 0; d < dim; d++) {
      dot += target[d] * hv[d];
      na += target[d] * target[d];
      nb += hv[d] * hv[d];
    }
    const sim = dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
    if (sim > bestSim) {
      bestSim = sim;
      bestRow = h;
    }
  }
  let reason = `Cosine similarity <b>${fmt(c.score, 3)}</b> between this item's learned embedding and the user's two-tower query vector.`;
  if (bestRow >= 0) {
    const h = ds.items[bestRow];
    reason += ` Closest to a watched item: <b>#${h.id}</b> (${h.cat}), embedding similarity ${fmt(bestSim, 3)}.`;
  }
  if (state.strategy === "mmr") {
    reason += ` Position reflects the MMR trade-off at λ=${state.relevanceWeight.toFixed(2)}${state.popularityWeight ? `, popularity bias ${state.popularityWeight.toFixed(1)}` : ""}.`;
  }
  return reason;
}

// --- small widgets ----------------------------------------------------------
function metric(label, value, tip) {
  return el("div", { class: "metric", title: tip || "" }, [
    el("div", { class: "metric-value", text: value }),
    el("div", { class: "metric-label", text: label }),
  ]);
}

function sliderRow(label, min, max, step, value, onInput, tip, format) {
  const out = el("output", { text: format ? format(value) : value });
  const input = el("input", {
    type: "range",
    min,
    max,
    step,
    value,
    class: "slider",
    "aria-label": label,
    onInput: (e) => {
      const v = Number(e.target.value);
      out.textContent = format ? format(v) : v;
      onInput(v);
    },
  });
  const row = el("div", { class: "slider-row" }, [
    el("div", { class: "slider-head" }, [
      el("label", { text: label, title: tip || "" }),
      out,
    ]),
    input,
  ]);
  return { row, input };
}

function selectRow(label, options, onChange) {
  const sel = el("select", {
    class: "control",
    "aria-label": label,
    onChange: (e) => onChange(e.target.value),
  });
  options.forEach((o) => sel.append(el("option", { value: o, text: o })));
  return el("div", { class: "field" }, [el("label", { text: label }), sel]);
}
