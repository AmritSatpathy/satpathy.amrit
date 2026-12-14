/**
 * Data loader. Fetches versioned JSON artifacts from ./data with graceful
 * handling of missing or empty files. All paths are relative so the showcase
 * works when copied into public/projects/agentic-rag/. No network beyond the
 * bundled files; fetch of a local relative path only.
 */

const FILES = {
  projectStatus: "data/project-status.json",
  architecture: "data/architecture.json",
  documents: "data/documents.json",
  queries: "data/queries.json",
  executionTraces: "data/execution-traces.json",
  retrievalResults: "data/retrieval-results.json",
  evaluationResults: "data/evaluation-results.json",
  benchmarkResults: "data/benchmark-results.json",
  failureCases: "data/failure-cases.json",
};

const cache = {};

async function loadOne(path) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) return { __missing: true, __reason: `HTTP ${res.status}`, path };
    const json = await res.json();
    return json;
  } catch (e) {
    return { __missing: true, __reason: String(e), path };
  }
}

export async function loadAll() {
  if (cache.all) return cache.all;
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, path]) => [key, await loadOne(path)])
  );
  cache.all = Object.fromEntries(entries);
  return cache.all;
}

export function isMissing(obj) {
  return !obj || obj.__missing === true;
}

/** Provenance summary string for the footer. */
export function provenanceSummary(all) {
  const present = Object.values(all).filter((o) => !isMissing(o)).length;
  const total = Object.keys(all).length;
  return `${present}/${total} data artifacts loaded · genuine project data tagged "actual"`;
}
