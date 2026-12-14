/**
 * Showcase bootstrap: theme, tab routing and view dispatch.
 * Vanilla ES modules, no build step, no external dependencies.
 */

import { loadAll, provenanceSummary } from "./js/data.js";
import { clear, loading } from "./js/ui.js";

import { renderOverview } from "./js/views/overview.js";
import { renderChat } from "./js/views/chat.js";
import { renderReplay } from "./js/views/replay.js";
import { renderPlayground } from "./js/views/playground.js";
import { renderChunking } from "./js/views/chunking-view.js";
import { renderComparison } from "./js/views/comparison.js";
import { renderEvaluation } from "./js/views/evaluation.js";
import { renderFailures } from "./js/views/failures.js";
import { renderArchitecture } from "./js/views/architecture.js";

const VIEWS = {
  overview: renderOverview,
  chat: renderChat,
  replay: renderReplay,
  playground: renderPlayground,
  chunking: renderChunking,
  comparison: renderComparison,
  evaluation: renderEvaluation,
  failures: renderFailures,
  architecture: renderArchitecture,
};

const root = document.getElementById("view-root");
const tabs = Array.from(document.querySelectorAll(".tab"));
let DATA = null;

/* ---------- Theme ---------- */
function initTheme() {
  const saved = localStorage.getItem("rag-showcase-theme");
  const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  const theme = saved || (prefersLight ? "light" : "dark");
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-toggle");
  btn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("rag-showcase-theme", next);
  });
}

/* ---------- Routing ---------- */
function currentView() {
  const hash = location.hash.replace(/^#/, "");
  return VIEWS[hash] ? hash : "overview";
}

async function navigate(view, push = true) {
  if (!VIEWS[view]) view = "overview";
  tabs.forEach((t) => t.setAttribute("aria-current", t.dataset.view === view ? "page" : "false"));
  if (push && location.hash !== `#${view}`) location.hash = view;
  clear(root);
  root.appendChild(loading());
  try {
    const node = await VIEWS[view](DATA);
    clear(root);
    root.appendChild(node);
  } catch (e) {
    clear(root);
    root.appendChild(
      Object.assign(document.createElement("div"), {
        className: "empty-state",
        textContent: `Failed to render "${view}": ${e.message}`,
      })
    );
    console.error(e);
  }
  document.getElementById("main").scrollIntoView({ block: "start" });
}

tabs.forEach((t) =>
  t.addEventListener("click", () => navigate(t.dataset.view))
);
window.addEventListener("hashchange", () => navigate(currentView(), false));

// Allow in-app links (e.g. "open replay for trace X") via custom event.
window.addEventListener("rag-navigate", (e) => {
  navigate(e.detail.view);
});

/* ---------- Boot ---------- */
async function boot() {
  initTheme();
  root.appendChild(loading("Loading bundled project data…"));
  DATA = await loadAll();
  const footer = document.getElementById("data-provenance");
  footer.textContent = provenanceSummary(DATA);
  await navigate(currentView(), false);
}

boot();
