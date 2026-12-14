import { el, clear, badge, callout, emptyState, fmtMs, escapeHtml } from "../ui.js";
import { isMissing } from "../data.js";

export async function renderChat(data) {
  const wrap = el("div");
  wrap.appendChild(
    el("div", { class: "view-head" }, [
      el("h1", { text: "RAG interface — recorded replay" }),
      el("p", {
        text:
          "Pick a query from the curated library to replay its genuine recorded run: routing, retrieval, the grounded " +
          "answer and inspectable citations. Arbitrary free-text questions are not answered by a live model here.",
      }),
    ])
  );

  if (isMissing(data.queries) || isMissing(data.executionTraces)) {
    wrap.appendChild(emptyState("Query library unavailable", "queries.json or execution-traces.json is missing."));
    return wrap;
  }

  wrap.appendChild(
    callout(
      "Responses below are <strong>replayed from recorded pipeline runs</strong> (deterministic mock generator for the " +
        "development set; a real local Qwen2.5 0.5B for the workflow smoke traces). No hosted LLM is called.",
      "warn"
    )
  );

  const traceById = Object.fromEntries(data.executionTraces.traces.map((t) => [t.id, t]));
  const queries = data.queries.queries;

  // Scenario filter chips
  const scenarios = ["All", ...data.queries.scenarios];
  let activeScenario = "All";
  const chipRow = el("div", { class: "chips", style: "margin-bottom:14px" });

  const layout = el("div", { class: "chat-wrap" });
  const lib = el("div", { class: "card chat-lib" });
  const thread = el("div", { class: "card" }, [
    el("div", { class: "empty-state", id: "thread-empty" }, [
      el("div", { class: "es-icon", text: "💬" }),
      el("p", { class: "muted", text: "Select a query to replay its recorded run." }),
    ]),
    el("div", { class: "chat-thread", id: "thread-body" }),
  ]);
  layout.append(lib, thread);

  function renderLib() {
    clear(lib);
    lib.appendChild(el("h3", { class: "sub", text: `Query library (${queries.length})` }));
    const filtered = queries.filter(
      (q) => activeScenario === "All" || q.scenario === activeScenario
    );
    for (const q of filtered) {
      const item = el("div", { class: "q-item", tabindex: "0", role: "button" }, [
        el("div", { class: "q-text", text: q.query }),
        el("div", { class: "q-meta" }, [
          badge(q.recorded_status || (q.has_recorded_trace ? "recorded" : "no-trace"),
            q.recorded_status === "answered" ? "answered" : q.recorded_status === "abstained" ? "abstained" : "planned"),
          el("span", { text: q.scenario }),
        ]),
      ]);
      const activate = () => {
        document.querySelectorAll(".q-item.active").forEach((n) => n.classList.remove("active"));
        item.classList.add("active");
        showTrace(q);
      };
      item.addEventListener("click", activate);
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
      });
      lib.appendChild(item);
    }
    if (!filtered.length) lib.appendChild(el("p", { class: "muted", text: "No queries in this scenario." }));
  }

  function showTrace(q) {
    const body = thread.querySelector("#thread-body");
    const emptyEl = thread.querySelector("#thread-empty");
    emptyEl.style.display = "none";
    clear(body);

    // User bubble
    body.appendChild(message("user", "🧑", el("div", { text: q.query })));

    const trace = q.trace_id ? traceById[q.trace_id] : null;
    if (!trace) {
      body.appendChild(
        message("bot", "🤖",
          el("div", {}, [
            callout(
              "No recorded trace is bundled for this query. It is a <strong>compound/multi-hop</strong> case whose " +
                "aggregate coverage, retrieval-call and latency measurements live in the Retrieval Comparison tab " +
                "(report/m6-adaptive-comparison.json). Per-run answer text was not exported.",
              ""
            ),
          ]))
      );
      return;
    }
    body.appendChild(botAnswer(trace));
  }

  function botAnswer(trace) {
    const container = el("div");
    const statusBadge = badge(trace.answer_status, trace.answer_status);

    let answerNode;
    if (trace.answer_status === "answered") {
      const answerText = trace.answer_text || "(answer text not recorded)";
      answerNode = el("div", { html: renderCitations(answerText) });
    } else {
      answerNode = el("div", {}, [
        el("p", { style: "margin:0 0 6px" }, [
          el("strong", { text: "Abstained. " }),
          el("span", { class: "muted", text: reasonText(trace.reason) }),
        ]),
        el("p", { class: "faint", style: "margin:0;font-size:12.5px",
          text: "The guarded workflow declined to answer rather than emit an unsupported claim." }),
      ]);
    }

    const head = el("div", { style: "display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap" }, [
      statusBadge,
      el("span", { class: "faint", style: "font-size:12px", text: trace.provider || trace.trace?.model || "" }),
    ]);

    // Mini trace pills
    const u = trace.usage || {};
    const t = trace.trace || {};
    const pills = el("div", { class: "trace-mini" });
    addPill(pills, "mode", t.retrieval_mode || trace.decision?.route);
    addPill(pills, "retrieval", fmtMs(t.retrieval_ms));
    addPill(pills, "steps", u.steps);
    addPill(pills, "model calls", u.model_calls);
    addPill(pills, "tool calls", u.tool_calls);
    addPill(pills, "in tok", t.reported_input_tokens ?? u.reported_input_tokens ?? u.input_tokens_charged);
    addPill(pills, "out tok", t.reported_output_tokens ?? u.reported_output_tokens);
    addPill(pills, "elapsed", fmtMs(u.elapsed_ms));

    container.append(head, answerNode);

    // Citations
    const contexts = trace.contexts || [];
    if (contexts.length) {
      const cc = el("div", { style: "margin-top:12px" }, [el("h3", { class: "sub", text: "Sources (click [S#] above)" })]);
      for (const ctx of contexts) {
        cc.appendChild(citationCard(ctx));
      }
      container.appendChild(cc);
    } else if (trace.tool_result) {
      container.appendChild(toolCard(trace.tool_result));
    }

    container.appendChild(pills);

    // Replay link
    const link = el("button", { class: "btn", style: "margin-top:12px" }, "▶ Open in Execution Replay");
    link.addEventListener("click", () => {
      sessionStorage.setItem("replay-select", trace.id);
      window.dispatchEvent(new CustomEvent("rag-navigate", { detail: { view: "replay" } }));
    });
    container.appendChild(link);

    return message("bot", "🤖", container);
  }

  function citationCard(ctx) {
    const card = el("div", { class: "citation-card", id: `cite-${ctx.citation_id}` });
    card.appendChild(
      el("div", { class: "ctitle" }, [
        el("span", { text: `[${ctx.citation_id}] ${ctx.chunk_id ? ctx.chunk_id.slice(0, 8) : ""}` }),
        el("span", { class: "faint", style: "font-weight:400", text: `chars ${ctx.char_start}–${ctx.char_end}` }),
      ])
    );
    card.appendChild(el("div", { class: "ctext", text: ctx.text }));
    return card;
  }

  function toolCard(tr) {
    const card = el("div", { class: "citation-card" });
    card.appendChild(el("div", { class: "ctitle" }, [el("span", { text: `Tool: ${tr.tool}` }), el("span", { class: "faint", text: tr.status })]));
    card.appendChild(el("div", { class: "ctext", text: `${tr.answer}\n\nsource: ${tr.source}\nelapsed: ${fmtMs(tr.elapsed_ms)}\nsha256: ${(tr.output_sha256||"").slice(0,16)}…` }));
    return card;
  }

  // Build scenario chips
  scenarios.forEach((s) => {
    const chip = el("button", { class: `chip ${s === activeScenario ? "active" : ""}`, text: s });
    chip.addEventListener("click", () => {
      activeScenario = s;
      chipRow.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.textContent === s));
      renderLib();
    });
    chipRow.appendChild(chip);
  });

  wrap.append(chipRow, layout);
  renderLib();
  return wrap;
}

function message(who, avatar, content) {
  return el("div", { class: `msg ${who}` }, [
    el("div", { class: "avatar", text: avatar }),
    el("div", { class: "bubble" }, content),
  ]);
}

function addPill(container, label, value) {
  if (value == null || value === "") return;
  container.appendChild(el("span", { class: "pill", text: `${label}: ${value}` }));
}

function reasonText(reason) {
  const map = {
    insufficient_evidence: "insufficient supporting evidence in the fitted context",
    budget_exhausted: "a resource budget was exhausted before answering",
    tools_required: "the query needs an external tool that was not enabled",
    ambiguous_query: "the query was classified as ambiguous",
    unsupported_query: "the query is outside the supported corpus",
  };
  return map[reason] || reason || "—";
}

/** Turn [S1], [S2] markers into clickable citation anchors. */
function renderCitations(text) {
  const safe = escapeHtml(text);
  return safe.replace(/\[(S\d+)\]/g, (_, id) =>
    `<span class="cite" role="button" tabindex="0" data-cite="${id}" onclick="document.getElementById('cite-${id}')?.scrollIntoView({block:'center'});document.getElementById('cite-${id}')?.animate([{background:'var(--accent-soft)'},{background:'transparent'}],{duration:900})">[${id}]</span>`
  );
}
