// Interactive multi-stage funnel.
//
// Two complementary views:
//  1. A LIVE funnel driven by the browser's own two-tower retrieval + MMR for the
//     selected user, showing candidate counts and score/position changes per stage
//     and letting the visitor follow an item through the stages.
//  2. REAL cascade traces from the frozen M9 offline study, showing the adaptive
//     controller's measured stage choices and per-stage latency (serial replay).

import { el, clear, fmt } from "../ui.js";
import { retrieve, rerank } from "../engine.js";

const PROFILES = {
  fast: { retrieve: 100, rank: 50, rerank: 20 },
  balanced: { retrieve: 300, rank: 150, rerank: 50 },
  quality: { retrieve: 1000, rank: 500, rerank: 100 },
};

export function renderFunnel(root, ds) {
  clear(root);
  const state = { userIndex: 0, profile: "balanced", returnK: 10, tracked: null };

  const head = el("div", { class: "section-head" }, [
    el("h2", { text: "Multi-stage retrieval funnel" }),
    el("p", {
      class: "muted",
      text: "User context → candidate retrieval → ranking → re-ranking → final list. The live funnel recomputes in your browser; the measured traces come from the frozen offline study.",
    }),
  ]);
  root.append(head);

  // Controls
  const bar = el("div", { class: "funnel-bar card" });
  const userSel = el("select", {
    class: "control",
    "aria-label": "User",
    onChange: (e) => {
      state.userIndex = Number(e.target.value);
      state.tracked = null;
      renderLive();
    },
  });
  ds.users.forEach((u) =>
    userSel.append(el("option", { value: u.i, text: `User #${u.id} (${u.prior} prior views)` })),
  );
  const profSel = el("select", {
    class: "control",
    "aria-label": "Policy profile",
    onChange: (e) => {
      state.profile = e.target.value;
      state.tracked = null;
      renderLive();
    },
  });
  Object.keys(PROFILES).forEach((p) =>
    profSel.append(el("option", { value: p, text: `${p} profile`, selected: p === "balanced" })),
  );
  bar.append(
    field("User", userSel),
    field("Profile", profSel),
    el("div", { class: "funnel-legend" }, [
      el("span", { class: "badge live" }, "LIVE stages"),
      el("span", { class: "muted small", text: "click any item to trace it through the funnel" }),
    ]),
  );
  root.append(bar);

  const liveWrap = el("div", { class: "funnel-live" });
  root.append(liveWrap);

  function renderLive() {
    clear(liveWrap);
    const prof = PROFILES[state.profile];
    const k = state.returnK;

    // Stage 0: context
    const user = ds.users[state.userIndex];

    // Stage 1: retrieval (live)
    const retrieved = retrieve(ds, state.userIndex, prof.retrieve);
    // Stage 2: ranking. We do not ship LightGBM; the honest, live stand-in is the
    // retrieval cosine order truncated to the rank width. This is labelled.
    const ranked = retrieved.slice(0, prof.rank);
    // Stage 3: re-ranking (live MMR, the real algorithm)
    const reranked = rerank(ds, ranked, {
      k: Math.min(k, prof.rerank),
      limit: prof.rerank,
      relevanceWeight: 0.75,
      popularityWeight: 0,
    });
    const finalList = reranked.slice(0, k);

    const stages = [
      { name: "Context", count: 1, note: `${user.prior} prior views · ${user.hist.length} in history`, items: null },
      { name: "Retrieval", count: retrieved.length, note: `two-tower + cosine, width ${prof.retrieve}`, items: retrieved, live: true },
      { name: "Ranking", count: ranked.length, note: `width ${prof.rank}`, items: ranked, approx: true },
      { name: "Re-ranking", count: reranked.length, note: `MMR λ=0.75, prefix ${prof.rerank}`, items: reranked, live: true },
      { name: "Final", count: finalList.length, note: `top ${k}`, items: finalList, live: true },
    ];

    const row = el("div", { class: "funnel-stages" });
    const rankMap = new Map(); // item id -> rank per stage for position-change coloring
    stages.forEach((s, si) => {
      row.append(stageCard(ds, s, si, stages.length, state, (id) => {
        state.tracked = state.tracked === id ? null : id;
        renderLive();
      }));
    });
    liveWrap.append(row);

    // Tracked item journey
    if (state.tracked != null) {
      liveWrap.append(journey(ds, state.tracked, stages));
    }

    // Approximation note
    liveWrap.append(
      el("p", { class: "note" }, [
        el("b", { text: "Note on the ranking stage: " }),
        "the live funnel ranks by the two-tower cosine order (LightGBM is not shipped to the browser). ",
        "The measured latency and quality effect of the real LightGBM ranker are shown in the traces below and in the evaluation dashboard.",
      ]),
    );

    renderTraces();
  }

  // --- Real traces ----------------------------------------------------------
  const tracesWrap = el("div", { class: "funnel-traces" });
  root.append(tracesWrap);

  function renderTraces() {
    clear(tracesWrap);
    if (!ds.traces || !ds.traces.traces?.length) return;
    tracesWrap.append(
      el("div", { class: "section-head" }, [
        el("h3", { text: "Measured adaptive-cascade traces" }),
        el("p", { class: "muted", html: `${ds.traces.traces.length} real trace records from the frozen offline study (serial CPU replay). Each shows the adaptive controller's stage choices, exit reason and per-stage latency.` }),
      ]),
    );
    // Group selector by budget + exit
    const budgets = [...new Set(ds.traces.traces.map((t) => t.budget_ms))].sort((a, b) => a - b);
    const filterBar = el("div", { class: "trace-filter" });
    let budgetFilter = budgets[0];
    let regimeFilter = "standard";
    const bSel = el("select", { class: "control", "aria-label": "Budget", onChange: (e) => { budgetFilter = Number(e.target.value); drawTable(); } });
    budgets.forEach((b) => bSel.append(el("option", { value: b, text: `${b} ms budget` })));
    const rSel = el("select", { class: "control", "aria-label": "Exposure regime", onChange: (e) => { regimeFilter = e.target.value; drawTable(); } });
    ["standard", "random"].forEach((r) => rSel.append(el("option", { value: r, text: `${r} exposures` })));
    filterBar.append(field("Budget", bSel), field("Regime", rSel));
    tracesWrap.append(filterBar);

    const tableWrap = el("div", { class: "trace-table-wrap" });
    tracesWrap.append(tableWrap);

    function drawTable() {
      clear(tableWrap);
      const rows = ds.traces.traces
        .filter((t) => t.budget_ms === budgetFilter && t.regime === regimeFilter)
        .slice(0, 12);
      const table = el("table", { class: "trace-table" });
      table.append(el("thead", {}, el("tr", {}, [
        th("User"), th("Exit"), th("Retrieve"), th("Rank"), th("Rerank"),
        th("Retrieved"), th("Ranked"), th("Margin"), th("Total ms"), th("Deadline"),
      ])));
      const tbody = el("tbody");
      rows.forEach((t) => {
        tbody.append(el("tr", { class: t.actual_miss ? "miss" : "" }, [
          td(`#${t.user_id}`),
          el("td", {}, el("span", { class: `pill exit-${t.exit}`, text: t.exit })),
          td(t.retrieval_profile || "—"),
          td(t.ranking_profile || "—"),
          td(t.reranking_profile || "—"),
          td(t.retrieved),
          td(t.ranked),
          td(t.retrieval_margin == null ? "—" : fmt(t.retrieval_margin, 3)),
          td(fmt(t.total_ms, 2)),
          el("td", {}, el("span", { class: t.actual_miss ? "pill miss" : "pill ok", text: t.actual_miss ? "miss" : "met" })),
        ]));
      });
      table.append(tbody);
      tableWrap.append(table);
      if (!rows.length) tableWrap.append(el("p", { class: "muted", text: "No traces for this combination." }));
    }
    drawTable();
  }

  renderLive();
}

function stageCard(ds, s, si, total, state, onPick) {
  const card = el("div", { class: "stage-card" });
  card.append(
    el("div", { class: "stage-top" }, [
      el("div", { class: "stage-name", text: s.name }),
      el("div", { class: "stage-count", text: s.count }),
    ]),
    el("div", { class: "stage-note", text: s.note }),
  );
  if (s.live) card.append(el("span", { class: "badge live small" }, "live"));
  if (s.approx) card.append(el("span", { class: "badge approx small" }, "cosine order"));

  if (s.items) {
    const list = el("ul", { class: "stage-items" });
    s.items.slice(0, 8).forEach((c, idx) => {
      const it = ds.items[c.i];
      const tracked = state.tracked === it.id;
      list.append(
        el("li", {
          class: "stage-item" + (tracked ? " tracked" : ""),
          onClick: () => onPick(it.id),
          title: `cosine ${fmt(c.score, 3)}`,
        }, `${idx + 1}. #${it.id}`),
      );
    });
    if (s.items.length > 8) list.append(el("li", { class: "stage-more", text: `+${s.items.length - 8} more` }));
    card.append(list);
  }
  if (si < total - 1) card.append(el("div", { class: "stage-arrow", text: "→" }));
  return card;
}

function journey(ds, id, stages) {
  const it = ds.idToItem.get(id);
  const wrap = el("div", { class: "journey card" });
  wrap.append(el("h4", { html: `Tracking item <b>#${id}</b> (${it?.cat || "?"})` }));
  const steps = el("div", { class: "journey-steps" });
  stages.forEach((s) => {
    if (!s.items) {
      steps.append(el("div", { class: "jstep" }, [el("div", { class: "jstep-name", text: s.name }), el("div", { class: "jstep-pos muted", text: "—" })]));
      return;
    }
    const pos = s.items.findIndex((c) => ds.items[c.i].id === id);
    steps.append(
      el("div", { class: "jstep" + (pos < 0 ? " dropped" : "") }, [
        el("div", { class: "jstep-name", text: s.name }),
        el("div", { class: "jstep-pos", text: pos < 0 ? "dropped" : `rank ${pos + 1}` }),
      ]),
    );
  });
  wrap.append(steps);
  return wrap;
}

function field(label, control) {
  return el("div", { class: "field" }, [el("label", { text: label }), control]);
}
function th(t) { return el("th", { text: t }); }
function td(t) { return el("td", { text: t }); }
