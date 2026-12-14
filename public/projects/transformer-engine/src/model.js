// Architecture + resource formulas, ported 1:1 from the repository.
// Sources: model/decoder.py, model/attention.py, DESIGN.md "Model and execution",
// profiling/metrics.py estimated_training_flops. All parameter counts match the
// analytic formula asserted in tests/test_model.py:test_shape_and_parameter_count
// and are cross-checked against showcase/data/fixtures.json.

export const WEIGHT_STD = 0.02;
export const NORM_EPS = 1e-5;
export const ROPE_BASE = 10000;

// Reference configurations drawn from the actual repo configs.
export const REFERENCE_CONFIGS = {
  smoke: {
    label: "CPU smoke / M10 CPU (configs/smoke.toml, m10-cpu.toml)",
    vocab_size: 512, context_length: 32, d_model: 32, num_heads: 4,
    num_layers: 2, ffn_dim: 128, num_kv_heads: null,
    position_encoding: "learned", normalization: "layernorm",
    feedforward: "gelu", tie_embeddings: true,
  },
  cuda: {
    label: "CUDA conventional (configs/m10-local-cuda.toml)",
    vocab_size: 512, context_length: 256, d_model: 256, num_heads: 8,
    num_layers: 4, ffn_dim: 1024, num_kv_heads: null,
    position_encoding: "learned", normalization: "layernorm",
    feedforward: "gelu", tie_embeddings: true,
  },
  modern_cuda: {
    label: "CUDA modern (GQA·RoPE·RMSNorm·SwiGLU)",
    vocab_size: 512, context_length: 256, d_model: 256, num_heads: 8,
    num_layers: 4, ffn_dim: 683, num_kv_heads: 2,
    position_encoding: "rope", normalization: "rmsnorm",
    feedforward: "swiglu", tie_embeddings: true,
  },
};

export function resolveKvHeads(cfg) {
  return cfg.num_kv_heads == null ? cfg.num_heads : cfg.num_kv_heads;
}

export function headDim(cfg) {
  return Math.floor(cfg.d_model / cfg.num_heads);
}

// Per-block parameter contributions (DESIGN.md "Model and execution").
// A = 2(D+K)(D+1); K = Hkv*d. qkv weight D*(D+2K) + bias (D+2K); out_proj D*D + D.
export function attentionParams(cfg) {
  const D = cfg.d_model;
  const K = resolveKvHeads(cfg) * headDim(cfg);
  const qkv = D * (D + 2 * K) + (D + 2 * K);
  const out = D * D + D;
  return qkv + out;
}

// FFN: GELU M = 2DF + F + D ; SwiGLU M = 3DF + 2F + D (biased projections).
export function ffnParams(cfg) {
  const D = cfg.d_model, F = cfg.ffn_dim;
  if (cfg.feedforward === "swiglu") return 3 * D * F + 2 * F + D;
  return 2 * D * F + F + D;
}

// Norm: LayerNorm 2D (weight+bias), RMSNorm D (weight only). Two per block.
export function normParamsPerSite(cfg) {
  return cfg.normalization === "rmsnorm" ? cfg.d_model : 2 * cfg.d_model;
}

// Full decoder count: VD + P + L(A + M + 2N) + N  (+ VD if untied).
export function parameterCount(cfg) {
  const D = cfg.d_model, V = cfg.vocab_size, L = cfg.num_layers;
  const embeddings = V * D;
  const positions = cfg.position_encoding === "learned" ? cfg.context_length * D : 0;
  const perBlock = attentionParams(cfg) + ffnParams(cfg) + 2 * normParamsPerSite(cfg);
  const finalNorm = normParamsPerSite(cfg);
  const lmHead = cfg.tie_embeddings ? 0 : V * D;
  return {
    total: embeddings + positions + L * perBlock + finalNorm + lmHead,
    embeddings, positions, perBlock, finalNorm, lmHead,
    attentionPerBlock: attentionParams(cfg),
    ffnPerBlock: ffnParams(cfg),
    normPerBlock: 2 * normParamsPerSite(cfg),
  };
}

// FLOP estimate — exact port of profiling/metrics.py estimated_training_flops.
// 2 FLOPs per multiply-add; forward + 2x backward (factor 3); +1 block forward if checkpointing.
export function estimatedTrainingFlops(cfg, batch, tokens, activationCheckpointing) {
  const width = cfg.d_model;
  const kvHeads = resolveKvHeads(cfg);
  const kvWidth = kvHeads * Math.floor(width / cfg.num_heads);
  const attentionWeights = width * (width + 2 * kvWidth) + width * width;
  const ffnProjections = cfg.feedforward === "swiglu" ? 3 : 2;
  const ffnWeights = ffnProjections * width * cfg.ffn_dim;
  const positions = batch * tokens;
  const blockForward = 2 * positions * (attentionWeights + ffnWeights) + 4 * positions * tokens * width;
  const blocksForward = cfg.num_layers * blockForward;
  const headForward = 2 * positions * width * cfg.vocab_size;
  return 3 * (blocksForward + headForward) + (activationCheckpointing ? blocksForward : 0);
}

// ---- Resource estimates (DESIGN.md "Precision and activation checkpointing",
// bounded profiler notes). Parameters/optimizer kept in FP32; autocast forward.
export const BYTES = { fp32: 4, fp16: 2, bf16: 2 };

// Optimizer state bytes per parameter (FP32 moments, tied counted once).
export const OPTIMIZER_STATE = {
  sgd: { perParam: 0, label: "SGD (no state)" },
  adam: { perParam: 8, label: "Adam (m, v)" },
  adamw: { perParam: 8, label: "AdamW (m, v)" },
};

export function resourceEstimate(cfg, opts) {
  const { batch, precision, optimizer, activationCheckpointing } = opts;
  const counts = parameterCount(cfg);
  const P = counts.total;

  // Parameters + gradients stored FP32 (master copy) regardless of autocast.
  const paramBytes = P * BYTES.fp32;
  const gradBytes = P * BYTES.fp32;
  const optBytes = P * OPTIMIZER_STATE[optimizer].perParam;

  // Activation memory estimate: per-layer hidden states + attention scores,
  // in the autocast compute dtype. Documented as a rough estimate, not measured.
  const actDtypeBytes = BYTES[precision];
  const T = cfg.context_length;
  const D = cfg.d_model;
  const Hq = cfg.num_heads;
  // Hidden activations retained per block for backward: residual stream (a few
  // D-width tensors) + attention probabilities [Hq,T,T]. We model ~6 D-width
  // buffers per block plus the score matrix, scaled by batch and layers.
  const hiddenPerLayer = 6 * batch * T * D * actDtypeBytes;
  const scoresPerLayer = batch * Hq * T * T * actDtypeBytes;
  let activation = cfg.num_layers * (hiddenPerLayer + scoresPerLayer);
  // Activation checkpointing stores only block inputs, recomputing the rest:
  // roughly one D-width tensor per block boundary instead of the full stack.
  if (activationCheckpointing) {
    activation = cfg.num_layers * batch * T * D * actDtypeBytes + (hiddenPerLayer + scoresPerLayer);
  }

  // Attention compute complexity (per forward pass, dense).
  const attnFlops = 4 * batch * Hq * T * T * headDim(cfg); // scores + context matmuls
  const trainFlops = estimatedTrainingFlops(cfg, batch, T, activationCheckpointing);

  // KV cache for autoregressive inference: 2 (K,V) * L * Hkv * d * seq * dtype.
  const kvHeads = resolveKvHeads(cfg);
  const kvCachePerToken = 2 * cfg.num_layers * kvHeads * headDim(cfg) * actDtypeBytes;
  const kvCacheFull = kvCachePerToken * T;

  return {
    counts,
    paramBytes, gradBytes, optBytes, activation,
    totalTraining: paramBytes + gradBytes + optBytes + activation,
    attnFlops, trainFlops,
    kvCachePerToken, kvCacheFull,
    quadraticNote: T * T,
  };
}

// The explorable stage list for the architecture diagram. Shapes use symbolic
// B,T and numeric model dims so users can see exact tensor shapes.
export function architectureStages(cfg) {
  const D = cfg.d_model, V = cfg.vocab_size, Hq = cfg.num_heads;
  const Hkv = resolveKvHeads(cfg), d = headDim(cfg), F = cfg.ffn_dim, L = cfg.num_layers;
  const c = parameterCount(cfg);
  const kvWidth = Hkv * d;

  const stages = [
    {
      id: "tokens", name: "Input tokens", shape: "[B, T]",
      badge: "input", params: 0,
      ops: "Integer token IDs, 1 ≤ T ≤ context_length",
      complexity: "—",
      desc: "Right-padded packed windows of byte-level BPE token IDs. Targets are shifted by one and padded positions map to −100 (ignored in the loss).",
    },
    {
      id: "token_emb", name: "Token embedding", shape: `[B, T, ${D}]`,
      badge: "embed", params: V * D,
      ops: `Lookup in Embedding(${V}, ${D})`,
      complexity: "O(B·T) lookups",
      desc: `Each token ID indexes a row of the ${V}×${D} embedding table. When tie_embeddings is on, this same matrix is reused as the output projection.`,
    },
  ];

  if (cfg.position_encoding === "learned") {
    stages.push({
      id: "pos_emb", name: "Learned positional embedding", shape: `[T, ${D}] → +`,
      badge: "position", params: cfg.context_length * D,
      ops: `Add Embedding(${cfg.context_length}, ${D})[0:T]`,
      complexity: "O(B·T·D)",
      desc: `Absolute learned positions summed onto the token embeddings. Switching to RoPE removes this ${cfg.context_length}×${D} table and instead rotates Q and K inside attention.`,
    });
  } else {
    stages.push({
      id: "rope", name: "Rotary position (RoPE)", shape: `cos,sin [T, ${d / 2}]`,
      badge: "position", params: 0,
      ops: `θ_k = p · ${ROPE_BASE}^(−2k/${d}); rotate adjacent Q,K pairs`,
      complexity: "O(B·Hq·T·d)",
      desc: `No position table. Adjacent coordinate pairs (2k, 2k+1) of Q and K are rotated by position-dependent angles (interleaved GPT-NeoX convention). Values are untouched. Requires even head_dim = ${d}.`,
    });
  }

  stages.push(
    {
      id: "block", name: `Decoder block × ${L}`, shape: `[B, T, ${D}]`,
      badge: "repeat", repeat: true, params: c.perBlock * L,
      ops: "Pre-norm residual: x += drop(Attn(Norm(x))); x += drop(FFN(Norm(x)))",
      complexity: `O(L·B·T²·${D})`,
      desc: `${L} identical pre-norm blocks. Each block = ${fmtInt(c.perBlock)} params (attention ${fmtInt(c.attentionPerBlock)} + FFN ${fmtInt(c.ffnPerBlock)} + 2 norms ${fmtInt(c.normPerBlock)}).`,
      children: true,
    },
    {
      id: "norm1", name: cfg.normalization === "rmsnorm" ? "RMSNorm (pre-attention)" : "LayerNorm (pre-attention)",
      shape: `[B, T, ${D}]`, badge: "norm", params: normParamsPerSite(cfg),
      ops: cfg.normalization === "rmsnorm" ? "γ ⊙ x / √(mean(x²) + ε)" : "γ ⊙ (x − μ)/σ + β",
      complexity: "O(B·T·D)", child: true,
      desc: cfg.normalization === "rmsnorm"
        ? `RMSNorm: gain only, no mean subtraction, ε = ${NORM_EPS}. FP16/BF16 inputs are upcast to FP32 before squaring, then cast back.`
        : `LayerNorm: subtract feature mean, divide by std, learn gain + bias, ε = ${NORM_EPS}.`,
    },
    {
      id: "attn", name: `Causal self-attention (${attnLabel(cfg)})`,
      shape: `scores [B, ${Hq}, T, T]`, badge: "attention",
      params: attentionParams(cfg), child: true,
      ops: `Fused QKV Linear(${D} → ${D + 2 * kvWidth}); split Q[${Hq}·${d}], K,V[${Hkv}·${d}]; scale 1/√${d}; softmax; out_proj`,
      complexity: `O(B·${Hq}·T²·${d})`,
      desc: `${Hq} query heads, ${Hkv} KV head${Hkv === 1 ? "" : "s"} (${attnLabel(cfg)}). Each KV head is shared by ${Hq / Hkv} consecutive query heads. Scores are masked above the diagonal and softmaxed over keys. ${cfg.attention_backend === "sdpa" ? "SDPA backend dispatches a fused kernel with a reference fallback." : "Reference backend materializes one score matrix per query head."}`,
    },
    {
      id: "res1", name: "Residual + dropout", shape: `[B, T, ${D}]`,
      badge: "residual", params: 0, child: true,
      ops: "x = x + dropout(attention_out)",
      complexity: "O(B·T·D)",
      desc: "The attention branch is added back to the residual stream. Residual output projections are initialized with std 0.02/√(2L) for stable depth scaling.",
    },
    {
      id: "norm2", name: cfg.normalization === "rmsnorm" ? "RMSNorm (pre-FFN)" : "LayerNorm (pre-FFN)",
      shape: `[B, T, ${D}]`, badge: "norm", params: normParamsPerSite(cfg), child: true,
      ops: cfg.normalization === "rmsnorm" ? "γ ⊙ x / √(mean(x²) + ε)" : "γ ⊙ (x − μ)/σ + β",
      complexity: "O(B·T·D)",
      desc: "Second normalization site, feeding the feed-forward network.",
    },
    {
      id: "ffn", name: `Feed-forward (${cfg.feedforward.toUpperCase()}, width ${F})`,
      shape: `[B, T, ${D}] → [B, T, ${F}] → [B, T, ${D}]`, badge: "ffn",
      params: ffnParams(cfg), child: true,
      ops: cfg.feedforward === "swiglu"
        ? `down(SiLU(gate(x)) ⊙ up(x)); 3 projections`
        : `down(GELU(up(x))); 2 projections`,
      complexity: `O(B·T·${D}·${F})`,
      desc: cfg.feedforward === "swiglu"
        ? `Gated SwiGLU with three biased projections. Width is chosen ≈ ⅔ of a GELU width to approximately match projection compute.`
        : `GELU MLP with two biased projections, expanding to ${F} and back to ${D}.`,
    },
    {
      id: "res2", name: "Residual + dropout", shape: `[B, T, ${D}]`,
      badge: "residual", params: 0, child: true,
      ops: "x = x + dropout(ffn_out)",
      complexity: "O(B·T·D)",
      desc: "The FFN branch is added back to the residual stream, completing the block.",
    },
    {
      id: "final_norm", name: cfg.normalization === "rmsnorm" ? "Final RMSNorm" : "Final LayerNorm",
      shape: `[B, T, ${D}]`, badge: "norm", params: normParamsPerSite(cfg),
      ops: "Normalize before the output projection",
      complexity: "O(B·T·D)",
      desc: "A single normalization after the last block, preceding the vocabulary projection.",
    },
    {
      id: "lm_head", name: cfg.tie_embeddings ? "Output projection (tied)" : "Output projection (untied)",
      shape: `[B, T, ${V}]`, badge: "output",
      params: cfg.tie_embeddings ? 0 : V * D,
      ops: `Linear(${D} → ${V}, bias=False)`,
      complexity: `O(B·T·${D}·${V})`,
      desc: cfg.tie_embeddings
        ? `Bias-free projection to vocabulary logits. The weight is the shared token embedding (counted once), so it adds no parameters.`
        : `Independent bias-free projection adding ${fmtInt(V * D)} parameters.`,
    },
  );
  return stages;
}

export function attnLabel(cfg) {
  const Hkv = resolveKvHeads(cfg);
  if (Hkv === cfg.num_heads) return "MHA";
  if (Hkv === 1) return "MQA";
  return "GQA";
}

export function fmtInt(n) {
  return Math.round(n).toLocaleString("en-US");
}
