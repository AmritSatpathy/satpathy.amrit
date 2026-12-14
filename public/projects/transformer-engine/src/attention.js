// Faithful browser port of the reference scaled dot-product attention in
// model/attention.py and the RoPE in model/rotary.py. Used both to drive the
// playground and to validate against float64 fixtures exported from PyTorch.
//
// Conventions matched exactly:
//  - fused QKV split (D, kv_width, kv_width)
//  - head reshape: Q -> [Hq, T, d], K/V -> [Hkv, T, d]
//  - RoPE interleaved pairs (2k, 2k+1), base 10000, angle p * base^(-2k/d)
//  - scale = 1/sqrt(d) applied AFTER Q·Kᵀ
//  - causal mask True == masked (j > i) -> -inf, softmax over keys
//  - KV head kv = h // (Hq/Hkv) shared across a query-head group

export function softmaxRow(row) {
  let max = -Infinity;
  for (const x of row) if (x > max && Number.isFinite(x)) max = x;
  if (!Number.isFinite(max)) max = 0;
  const exps = row.map((x) => (Number.isFinite(x) ? Math.exp(x - max) : 0));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

// RoPE factors: cos/sin tables [T, d/2]. Matches rotary_factors().
export function ropeFactors(T, headDim, base = 10000) {
  const cos = [], sin = [];
  for (let p = 0; p < T; p++) {
    const c = [], s = [];
    for (let k = 0; k < headDim; k += 2) {
      const freq = Math.pow(base, -k / headDim);
      const angle = p * freq;
      c.push(Math.cos(angle));
      s.push(Math.sin(angle));
    }
    cos.push(c); sin.push(s);
  }
  return { cos, sin };
}

// Rotate one [T, d] head in place-returning form. Matches apply_rotary().
export function applyRope(head, factors) {
  const { cos, sin } = factors;
  return head.map((row, t) => {
    const out = new Array(row.length);
    for (let k = 0; k < row.length; k += 2) {
      const even = row[k], odd = row[k + 1];
      const c = cos[t][k / 2], s = sin[t][k / 2];
      out[k] = even * c - odd * s;
      out[k + 1] = even * s + odd * c;
    }
    return out;
  });
}

// Deterministic pseudo-random tensors (only used when no fixture applies, e.g.
// when the user picks a shape outside the fixture set). Mulberry32 PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randNormal(rng) {
  // Box-Muller
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function makeTensor(heads, T, d, seed) {
  const rng = mulberry32(seed);
  const out = [];
  for (let h = 0; h < heads; h++) {
    const mat = [];
    for (let t = 0; t < T; t++) {
      const row = [];
      for (let i = 0; i < d; i++) row.push(Number(randNormal(rng).toFixed(4)));
      mat.push(row);
    }
    out.push(mat);
  }
  return out;
}

// Core computation. q: [Hq,T,d]; k,v: [Hkv,T,d]. Returns per-head traces.
// If useRope, applies RoPE to q and k first.
export function computeAttention({ q, k, v, numHeads, numKvHeads, headDim, causal, useRope }) {
  const T = q[0].length;
  const scale = 1 / Math.sqrt(headDim);
  const heads = [];
  let qr = q, kr = k;
  if (useRope) {
    const factors = ropeFactors(T, headDim);
    qr = q.map((h) => applyRope(h, factors));
    kr = k.map((h) => applyRope(h, factors));
  }
  const groupSize = numHeads / numKvHeads;
  for (let h = 0; h < numHeads; h++) {
    const kv = Math.floor(h / groupSize);
    const scores = [];
    const masked = [];
    const weights = [];
    const output = [];
    for (let i = 0; i < T; i++) {
      const srow = [], mrow = [];
      for (let j = 0; j < T; j++) {
        const sc = dot(qr[h][i], kr[kv][j]) * scale;
        srow.push(sc);
        if (causal && j > i) mrow.push(-Infinity);
        else mrow.push(sc);
      }
      scores.push(srow);
      masked.push(mrow);
      const w = softmaxRow(mrow);
      weights.push(w);
      const o = new Array(headDim).fill(0);
      for (let j = 0; j < T; j++) for (let c = 0; c < headDim; c++) o[c] += w[j] * v[kv][j][c];
      output.push(o);
    }
    heads.push({ h, kv, scores, masked, weights, output });
  }
  return { heads, scale, T };
}

// Max absolute difference between two nested arrays of numbers (nulls treated
// as -inf matches on both sides). Used for fixture validation.
export function maxAbsDiff(a, b) {
  let max = 0;
  const walk = (x, y) => {
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) walk(x[i], y[i]); return; }
    if (x === null || y === null) { if (x !== y) max = Infinity; return; }
    if (!Number.isFinite(x) || !Number.isFinite(y)) { if (x !== y) max = Infinity; return; }
    max = Math.max(max, Math.abs(x - y));
  };
  walk(a, b);
  return max;
}
