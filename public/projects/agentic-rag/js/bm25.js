/**
 * Browser-side BM25 lexical retrieval.
 *
 * This reproduces the reference implementation in showcase/tools/build_data.py
 * (k1=1.2, b=0.75) and an approximation of Qdrant's CODE tokenizer used by the
 * project's native BM25 index. The showcase validates these scores against the
 * Python-generated reference in data/retrieval-results.json.
 *
 * IDF form: ln(1 + (N - n + 0.5) / (n + 0.5))   (Lucene/Qdrant-style, non-negative)
 * Score:    sum_t idf(t) * (f * (k1+1)) / (f + k1 * (1 - b + b * dl/avgdl))
 */

const SPLIT = /[^a-z0-9]+/;
const CAMEL = /([a-z0-9])(?=[A-Z])/g;

/** Tokenize like the Python reference: camelCase split, lowercase, split non-alphanumeric. */
export function tokenize(text) {
  const decamel = text.replace(CAMEL, "$1 ");
  const out = [];
  for (const raw of decamel.split(/\s+/)) {
    for (const tok of raw.toLowerCase().split(SPLIT)) {
      if (tok) out.push(tok);
    }
  }
  return out;
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/**
 * Build a reusable BM25 index over documents: [{ chunk_id, text, ...meta }].
 */
export function buildIndex(docs, { k1 = 1.2, b = 0.75 } = {}) {
  const tokenized = docs.map((d) => tokenize(d.text));
  const docLen = tokenized.map((t) => t.length);
  const N = docs.length;
  const avgdl = N ? docLen.reduce((a, c) => a + c, 0) / N : 0;
  const df = new Map();
  const tf = tokenized.map((toks) => {
    const counts = new Map();
    for (const t of toks) counts.set(t, (counts.get(t) || 0) + 1);
    for (const t of counts.keys()) df.set(t, (df.get(t) || 0) + 1);
    return counts;
  });
  return { docs, tf, docLen, avgdl, df, N, k1, b };
}

/**
 * Score a query against a prebuilt index. Returns ranked hits with matched
 * terms and their per-term score contributions, sorted by (-score, chunk_id)
 * to match the Python reference tie-break.
 */
export function search(index, query, { topK = 10 } = {}) {
  const { docs, tf, docLen, avgdl, df, N, k1, b } = index;
  const qTerms = tokenize(query);
  const uniqueQ = [...new Set(qTerms)];
  const results = [];
  for (let i = 0; i < docs.length; i++) {
    const counts = tf[i];
    let score = 0;
    const matched = {};
    for (const term of qTerms) {
      const freq = counts.get(term);
      if (!freq) continue;
      const n = df.get(term) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      const denom = freq + k1 * (1 - b + b * (avgdl ? docLen[i] / avgdl : 0));
      const contrib = (idf * (freq * (k1 + 1))) / denom;
      score += contrib;
      matched[term] = round6((matched[term] || 0) + contrib);
    }
    results.push({
      chunk_id: docs[i].chunk_id,
      doc: docs[i],
      score: round6(score),
      matched_terms: matched,
      doc_len: docLen[i],
    });
  }
  results.sort((a, b2) =>
    a.score !== b2.score ? b2.score - a.score : a.chunk_id < b2.chunk_id ? -1 : 1
  );
  return { queryTerms: uniqueQ, hits: results.filter((r) => r.score > 0).slice(0, topK) };
}

/**
 * Validate the browser engine against a Python-generated reference case.
 * Returns { ok, maxDelta, mismatches } comparing top chunk ordering and scores.
 */
export function validateAgainstReference(index, refCase, tol = 1e-4) {
  const { hits } = search(index, refCase.query, { topK: refCase.bm25_reference.length });
  const ref = refCase.bm25_reference;
  let maxDelta = 0;
  const mismatches = [];
  const len = Math.min(hits.length, ref.length);
  for (let i = 0; i < len; i++) {
    const delta = Math.abs(hits[i].score - ref[i].score);
    maxDelta = Math.max(maxDelta, delta);
    if (hits[i].chunk_id !== ref[i].chunk_id) {
      mismatches.push(`rank ${i}: got ${hits[i].chunk_id.slice(0, 8)} expected ${ref[i].chunk_id.slice(0, 8)}`);
    } else if (delta > tol) {
      mismatches.push(`rank ${i} (${ref[i].chunk_id.slice(0, 8)}): Δscore=${delta.toFixed(6)}`);
    }
  }
  if (hits.length !== ref.length) {
    mismatches.push(`hit count ${hits.length} vs reference ${ref.length}`);
  }
  return { ok: mismatches.length === 0, maxDelta, mismatches };
}
