// Research engineering report content. Grounded in DESIGN.md, REPORT.md,
// docs/decisions/*, and the measured M10 evidence. Kept factual; no invented results.

export const REPORT_CARDS = [
  {
    title: "Architecture decisions",
    body: `
      <p>A pre-norm decoder: <code>x += drop(Attn(Norm(x)))</code> then <code>x += drop(FFN(Norm(x)))</code>,
      with a final norm before a bias-free vocabulary projection that can share the input embedding.
      Pre-norm keeps the residual path clean and trains stably without warmup gymnastics.</p>
      <ul>
        <li><b>Fused QKV</b> in a single <code>Linear(D → D + 2·kv_width)</code>; one matmul, then split.</li>
        <li><b>KV sharing</b> (MHA / GQA / MQA) selected purely by <code>num_kv_heads</code>; the reference
        path groups query heads so each KV head multiplies its whole group without materializing expanded K/V.</li>
        <li><b>RoPE</b> as an alternative to a learned position table, rotating interleaved Q/K coordinate pairs.</li>
        <li><b>RMSNorm</b> and <b>SwiGLU</b> as drop-in modern variants; LayerNorm + GELU remain the defaults
        so legacy checkpoints keep their exact layout.</li>
      </ul>`,
  },
  {
    title: "Numerical stability",
    body: `
      <ul>
        <li><b>Depth-scaled init.</b> Residual output projections (attention out-proj and FFN down) start at
        std <code>0.02/√(2L)</code>; other weights at <code>0.02</code>. This keeps residual-stream variance
        bounded as depth grows.</li>
        <li><b>RMSNorm in FP32.</b> FP16/BF16 inputs are upcast before squaring and reduced in FP32, then cast
        back, avoiding underflow in <code>mean(x²)</code>.</li>
        <li><b>FP16 loss scaling.</b> One dynamic scale per accumulation group; gradients are unscaled once
        before clipping, and GradScaler skips the step on a detected overflow (the skip still consumes its
        token and schedule budget).</li>
        <li><b>Scale after matmul.</b> Scores are <code>(Q·Kᵀ)·(1/√d)</code>, masked with <code>−∞</code> above
        the diagonal, then softmaxed — matching PyTorch SDPA to float64 in the tests.</li>
      </ul>`,
  },
  {
    title: "Performance bottlenecks",
    body: `
      <p>On the CPU matched-token study, the <b>system-optimized</b> arm (SDPA + activation checkpointing under
      FP32) was the <i>slowest</i> per update, because checkpointing recomputes each block in backward and the
      tiny width-32 model gets no kernel win from SDPA on CPU. On the GPU the same techniques reduced peak
      allocated memory instead (see the dashboard).</p>
      <ul>
        <li>Attention cost is quadratic in sequence length: scores are <code>[B, Hq, T, T]</code>.</li>
        <li>The FLOP estimate counts dense matmuls (2 FLOPs/MAC, forward + 2× backward, +1 block forward for
        checkpointing). It excludes softmax, norms, activations, and pointwise ops.</li>
        <li>The reference backend materializes one score matrix per query head; SDPA dispatches a fused kernel
        with a traced reference fallback when no kernel is available.</li>
      </ul>`,
  },
  {
    title: "Optimization trade-offs",
    body: `
      <p>The four budget protocols deliberately disagree about the "best" model, which is the whole point:</p>
      <ul>
        <li><b>Matched tokens / parameters</b> → <code>rope</code> (lowest dev loss at fixed data/size).</li>
        <li><b>Fixed active wall time</b> → <code>mqa</code> (cheapest update lets it take more steps).</li>
        <li><b>Fixed 1 GiB CUDA allocation</b> → <code>bf16</code> (lowest dev loss among feasible arms).</li>
      </ul>
      <p>The memory frontier retained BF16, the system-optimized arm, and a two-layer model at different loss
      levels — cheaper feasible alternatives for tighter deployments.</p>`,
  },
  {
    title: "Experimental methodology",
    body: `
      <ul>
        <li>Byte-level BPE fit on official TinyStories train docs; official validation split into
        <b>development</b> and <b>held-out test</b> by a seeded content hash.</li>
        <li>Normalized exact-duplicate exclusion prevents train/eval leakage; held-out test is touched only
        after the validation winner is frozen with a per-seed checkpoint digest.</li>
        <li>Paired model seeds (42, 43), fixed validation context and scored-target count per protocol, equal
        tuning allowances, and retained records of rejected/failed trials and search cost.</li>
        <li>Token-weighted gradient accumulation: each micro-batch's summed loss is divided by the group's total
        valid-target count, so short tail batches get their correct weight.</li>
      </ul>`,
  },
  {
    title: "Limitations",
    body: `
      <ul>
        <li>The dataset is a <b>small, synthetic, English-only</b> source-order prefix: 32 train / 8 dev / 8 test
        documents, vocabulary 512. Broad semantic overlap can remain after exact-duplicate removal.</li>
        <li><b>Two seeds</b> give limited precision; single runs support engineering observations, not strong
        comparative claims.</li>
        <li>The GPU results are <b>one laptop device</b> (RTX 3050 Ti, 4 GiB), one runtime, bounded execution.
        The 1 GiB cap admitted every CUDA trial, so the frontier shows trade-offs among feasible candidates.</li>
        <li>CPU and GPU studies use <b>different model sizes, budgets, and eval contexts</b> and are not directly
        comparable.</li>
        <li>FLOPs and the calculator's activation/KV-cache figures are <b>estimates</b>; only the dashboard's
        GPU peaks are measured allocator statistics.</li>
      </ul>`,
  },
  {
    title: "Reproducibility",
    body: `
      <p>Everything below runs offline against bundled fixtures except data preparation, which needs Hub access
      once and then caches.</p>
      <pre>uv sync --locked --group analysis
uv run --locked --group analysis pytest

# prepare the pinned TinyStories subset (first run needs Hub)
uv run --locked efficient-transformer-training-engine prepare-data \\
  --train-documents 32 --validation-documents 8 \\
  --test-documents 8 --vocab-size 512

# a CPU budget study, its report, and held-out finalize
uv run --locked efficient-transformer-training-engine study \\
  --data artifacts/data --config configs/m10-cpu.toml --run-dir runs/study
uv run --locked --group analysis efficient-transformer-training-engine report \\
  --study runs/study/tokens --output runs/study/analysis
uv run --locked efficient-transformer-training-engine finalize \\
  --study runs/study/tokens --data artifacts/data

# regenerate this showcase's validation fixtures from the PyTorch model
.venv/bin/python showcase/data/gen_fixtures.py</pre>`,
  },
];
