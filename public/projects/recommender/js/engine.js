// In-browser recommendation engine.
//
// This module performs GENUINE computation against the real exported model
// artifacts. The two-tower retrieval scores are exact cosine dot products of the
// trained item embeddings with the trained user query vectors (float32), which is
// mathematically identical to the FAISS Flat search in the Python repository. The
// MMR re-ranker is a faithful line-for-line port of src/readams/reranking/mmr.py.
//
// Nothing here is a mock. The only values that are *precomputed* in Python and
// loaded as data (not recomputed live) are the per-user query embeddings — the
// browser does not ship the PyTorch encoder, so query vectors come from the real
// model. All candidate scoring and re-ranking runs live in the browser.

/**
 * Exact cosine/dot retrieval. Scores every catalogue item against the user query
 * vector, returns the top-`k` by descending score with ascending-id tie-break
 * (matching the Python `_rank`/`np.lexsort((ids, -scores))` convention).
 *
 * @param {import('./data.js').Dataset} ds
 * @param {number} userIndex  dense index into the user query matrix
 * @param {number} k          number of candidates to return
 * @param {(item:object)=>boolean} [filterFn] optional eligibility filter
 * @returns {{i:number,id:number,score:number}[]}
 */
export function retrieve(ds, userIndex, k, filterFn) {
  const dim = ds.dim;
  const q = ds.userVector(userIndex);
  const emb = ds.itemEmb;
  const n = ds.items.length;
  const scores = new Float64Array(n);
  for (let r = 0; r < n; r++) {
    const base = r * dim;
    let s = 0;
    for (let d = 0; d < dim; d++) s += emb[base + d] * q[d];
    scores[r] = s;
  }
  // Build index array, optionally filtered by metadata eligibility.
  let order = [];
  for (let r = 0; r < n; r++) {
    if (filterFn && !filterFn(ds.items[r])) continue;
    order.push(r);
  }
  // Descending score, ascending item id tie-break.
  order.sort((a, b) => {
    const d = scores[b] - scores[a];
    if (d !== 0) return d;
    return ds.items[a].id - ds.items[b].id;
  });
  const top = order.slice(0, Math.max(0, k));
  return top.map((r) => ({ i: r, id: ds.items[r].id, score: scores[r] }));
}

/**
 * Popularity scoring from real training positive counts (ds item `pop`). Returns
 * top-k by descending count, ascending id tie-break.
 */
export function popularityRank(ds, k, filterFn) {
  let order = [];
  for (let r = 0; r < ds.items.length; r++) {
    if (filterFn && !filterFn(ds.items[r])) continue;
    order.push(r);
  }
  order.sort((a, b) => {
    const d = ds.items[b].pop - ds.items[a].pop;
    if (d !== 0) return d;
    return ds.items[a].id - ds.items[b].id;
  });
  return order
    .slice(0, k)
    .map((r) => ({ i: r, id: ds.items[r].id, score: ds.items[r].pop }));
}

// --- MMR re-ranking: faithful port of src/readams/reranking/mmr.py ----------

/**
 * Unit-normalize a vector with an overflow-safe rescale, mirroring
 * `unit_vectors` in mmr.py.
 */
function unitVector(vec, dim, offset) {
  let scale = 0;
  for (let d = 0; d < dim; d++) {
    const v = Math.abs(vec[offset + d]);
    if (v > scale) scale = v;
  }
  if (scale === 0) scale = 1;
  const scaled = new Float64Array(dim);
  let len = 0;
  for (let d = 0; d < dim; d++) {
    const v = vec[offset + d] / scale;
    scaled[d] = v;
    len += v * v;
  }
  len = Math.sqrt(len);
  if (len === 0) len = 1;
  for (let d = 0; d < dim; d++) scaled[d] /= len;
  return scaled;
}

/**
 * Greedy MMR over a descending-score candidate list. Returns the chosen
 * candidate positions (indices into the input arrays), exactly as
 * `rerank_positions` in mmr.py.
 *
 * @param {number[]} ids        candidate item ids (descending upstream order)
 * @param {number[]} scores     descending upstream scores aligned to ids
 * @param {Float32Array} itemEmb full item embedding matrix (row-major)
 * @param {number[]} rows        embedding row index for each candidate
 * @param {number} dim
 * @param {object} opts {k, limit, relevanceWeight, novelty?, noveltyWeight}
 * @returns {number[]} chosen positions into the deduplicated prefix
 */
export function mmrPositions(ids, scores, itemEmb, rows, dim, opts) {
  const { k, limit } = opts;
  const relevanceWeight = opts.relevanceWeight;
  const noveltyWeight = opts.noveltyWeight ?? 0;
  const novelty = opts.novelty ?? null;

  // Dedup: keep first occurrence of each id, then take first `limit` distinct.
  const seen = new Set();
  const prefix = [];
  for (let p = 0; p < ids.length && prefix.length < limit; p++) {
    if (seen.has(ids[p])) continue;
    seen.add(ids[p]);
    prefix.push(p);
  }
  const count = Math.min(k, prefix.length);
  if (count === 0) return [];
  if (relevanceWeight === 1 && noveltyWeight === 0) return prefix.slice(0, count);

  // Normalize relevance across the prefix to [0, 1] (utility).
  const values = prefix.map((p) => scores[p]);
  const scale = Math.max(Math.abs(values[0]), Math.abs(values[values.length - 1]));
  const vals = scale ? values.map((v) => v / scale) : values.slice();
  const span = vals[0] - vals[vals.length - 1];
  const lo = vals[vals.length - 1];
  let utility = vals.map((v) => (span ? (v - lo) / span : 0));
  if (noveltyWeight && novelty) {
    utility = utility.map(
      (u, idx) => (1 - noveltyWeight) * u + noveltyWeight * novelty[prefix[idx]],
    );
  }

  // Precompute unit vectors for the prefix if diversity matters.
  let unit = null;
  if (relevanceWeight < 1 && count > 1) {
    unit = prefix.map((p) => unitVector(itemEmb, dim, rows[p] * dim));
  }

  const chosen = [];
  const available = prefix.map(() => true);
  const redundancy = prefix.map(() => 0);
  for (let step = 0; step < count; step++) {
    let best = -1;
    let bestVal = -Infinity;
    for (let j = 0; j < prefix.length; j++) {
      if (!available[j]) continue;
      const val = step
        ? relevanceWeight * utility[j] - (1 - relevanceWeight) * redundancy[j]
        : utility[j];
      if (val > bestVal) {
        bestVal = val;
        best = j;
      }
    }
    chosen.push(best);
    available[best] = false;
    if (unit && step + 1 < count) {
      const bv = unit[best];
      for (let j = 0; j < prefix.length; j++) {
        if (!available[j]) continue;
        let dot = 0;
        const uv = unit[j];
        for (let d = 0; d < dim; d++) dot += uv[d] * bv[d];
        dot = Math.max(-1, Math.min(1, dot));
        const sim = (1 + dot) / 2;
        if (sim > redundancy[j]) redundancy[j] = sim;
      }
    }
  }
  return chosen.map((j) => prefix[j]);
}

/**
 * Convenience: re-rank a candidate list (from retrieve) with MMR and return the
 * re-ordered candidates. `relevanceWeight` is MMR's lambda: 1 = pure relevance,
 * 0 = pure diversity. `popularityWeight` optionally blends normalized popularity
 * as the novelty-style term's inverse (more popular = less novel).
 */
export function rerank(ds, candidates, opts) {
  const dim = ds.dim;
  const ids = candidates.map((c) => c.id);
  const scores = candidates.map((c) => c.score);
  const rows = candidates.map((c) => c.i);

  // Optional novelty vector in [0,1]. We support a popularity control that pushes
  // the list toward (positive) or away from (negative) popular items by using
  // 1 - popn (rarity) as the novelty signal. This is an explicit, labelled
  // educational control layered on the real MMR mechanism, not a model feature.
  let novelty = null;
  let noveltyWeight = 0;
  if (opts.popularityWeight && opts.popularityWeight !== 0) {
    const w = Math.abs(opts.popularityWeight);
    noveltyWeight = w;
    novelty = candidates.map((c) => {
      const rarity = 1 - ds.items[c.i].popn; // rare = high
      return opts.popularityWeight > 0 ? 1 - rarity : rarity;
    });
  }

  const positions = mmrPositions(ids, scores, ds.itemEmb, rows, dim, {
    k: opts.k,
    limit: opts.limit ?? candidates.length,
    relevanceWeight: opts.relevanceWeight,
    novelty,
    noveltyWeight,
  });
  return positions.map((p) => candidates[p]);
}

/** Mean pairwise embedding distance (1 - cosine) over a list: intra-list diversity. */
export function intraListDiversity(ds, candidates) {
  const dim = ds.dim;
  const n = candidates.length;
  if (n < 2) return 0;
  const units = candidates.map((c) => unitVector(ds.itemEmb, dim, c.i * dim));
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      let dot = 0;
      for (let d = 0; d < dim; d++) dot += units[a][d] * units[b][d];
      dot = Math.max(-1, Math.min(1, dot));
      sum += 1 - (1 + dot) / 2; // distance in [0,1]
      pairs++;
    }
  }
  return pairs ? sum / pairs : 0;
}

/** Catalogue coverage: distinct categories in a list divided by total categories. */
export function categoryCoverage(ds, candidates, totalCategories) {
  const set = new Set(candidates.map((c) => ds.items[c.i].cat));
  return totalCategories ? set.size / totalCategories : 0;
}
