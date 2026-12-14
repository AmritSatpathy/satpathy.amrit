// Entry point. Loads the genuine exported data, wires theme + tab routing, and
// mounts each view. Vanilla ES modules, no build step, no external dependencies.

import { Dataset } from "./js/data.js";
import { el, clear } from "./js/ui.js";
import { renderPlayground } from "./js/views/playground.js";
import { renderFunnel } from "./js/views/funnel.js";
import { renderEvaluation } from "./js/views/evaluation.js";
import { renderArchitecture } from "./js/views/architecture.js";
import { renderEngineering } from "./js/views/engineering.js";

const VIEWS = [
  { id: "playground", label: "Playground", render: renderPlayground },
  { id: "funnel", label: "Funnel", render: renderFunnel },
  { id: "evaluation", label: "Evaluation", render: renderEvaluation },
  { id: "architecture", label: "Architecture", render: renderArchitecture },
  { id: "engineering", label: "Engineering", render: renderEngineering },
];

const app = {
  ds: null,
  current: null,
  content: document.getElementById("content"),
};

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("recsys-theme", theme);
  } catch (_) {
    /* ignore storage errors */
  }
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = theme === "dark" ? "☀" : "☾";
}

function initTheme() {
  let theme = "dark";
  try {
    theme = localStorage.getItem("recsys-theme") || (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  } catch (_) {
    /* ignore */
  }
  setTheme(theme);
}

function route() {
  const hash = (location.hash || "#playground").slice(1);
  const view = VIEWS.find((v) => v.id === hash) || VIEWS[0];
  app.current = view.id;
  document.querySelectorAll(".nav-link").forEach((a) => {
    a.classList.toggle("active", a.dataset.view === view.id);
    if (a.dataset.view === view.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  clear(app.content);
  try {
    view.render(app.content, app.ds);
  } catch (err) {
    console.error(err);
    app.content.append(el("div", { class: "error" }, `Failed to render ${view.id}: ${err.message}`));
  }
  app.content.focus();
}

function buildNav() {
  const nav = document.getElementById("nav");
  VIEWS.forEach((v) => {
    nav.append(
      el("a", {
        class: "nav-link",
        href: `#${v.id}`,
        "data-view": v.id,
        text: v.label,
      }),
    );
  });
  document.getElementById("theme-toggle").addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
}

async function main() {
  initTheme();
  buildNav();
  const loading = el("div", { class: "loading" }, [
    el("div", { class: "spinner" }),
    el("p", { text: "Loading real model embeddings and evaluation evidence…" }),
  ]);
  app.content.append(loading);

  try {
    app.ds = await new Dataset().load();
  } catch (err) {
    console.error(err);
    clear(app.content);
    app.content.append(
      el("div", { class: "error card" }, [
        el("h3", { text: "Could not load showcase data" }),
        el("p", { text: err.message }),
        el("p", { class: "muted", text: "Serve the folder over HTTP (e.g. `python -m http.server`) rather than opening index.html via file:// — browsers block module + fetch over the file protocol." }),
      ]),
    );
    return;
  }

  window.addEventListener("hashchange", route);
  route();
}

main();
