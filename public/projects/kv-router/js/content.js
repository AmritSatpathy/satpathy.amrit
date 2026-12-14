// Static descriptive content: policy descriptions, architecture nodes, depth
// cards, methodology. Kept in one module so app.js stays focused on wiring.
// Every claim here is grounded in the project's DESIGN.md / result reports.

export const POLICY_INFO = {
  "random": {
    label: "Random",
    hint: "Uniform over candidates via a seeded stream. Ignores cache and load. Browser port is not bit-compatible with Python's MT19937.",
  },
  "round-robin": {
    label: "Round robin",
    hint: "Cycles through workers in lexical ID order. Load-blind to request size and cache.",
  },
  "least-outstanding": {
    label: "Least outstanding",
    hint: "Minimizes outstanding request count (queued + prefills + decodes). A strong, cache-blind load baseline.",
  },
  "least-workload": {
    label: "Least estimated workload",
    hint: "Minimizes projected cold prefill + decode work after placement, using the output-token hint.",
  },
  "max-prefix": {
    label: "Maximum prefix reuse",
    hint: "Maximizes observed matched prompt tokens. Pure cache affinity; can concentrate load badly.",
  },
  "fixed-weight": {
    label: "Fixed-weight cache + load",
    hint: "Minimizes projected work minus a fixed multiple of estimated prefill savings. The tuned comparator that won the M6 study.",
  },
  "load-threshold-affinity": {
    label: "Load-threshold affinity",
    hint: "Prefers the longest match if it clears a token threshold and the worker is within a load gap of the least-loaded worker; else least outstanding.",
  },
  "adaptive": {
    label: "Adaptive SLO-aware",
    hint: "Scores solo work + queue wait + freshness-discounted cache credit + occupancy pressure + predicted SLO tardiness.",
  },
  "adaptive-no-freshness": {
    label: "Adaptive − freshness",
    hint: "Ablation: trusts any delivered match at full credit (no metadata-age discount).",
  },
  "adaptive-no-pressure": {
    label: "Adaptive − pressure",
    hint: "Ablation: removes the cache-occupancy pressure term.",
  },
  "adaptive-no-slo": {
    label: "Adaptive − SLO",
    hint: "Ablation: removes the predicted-tardiness term.",
  },
};

export const ARCH_NODES = [
  {
    id: "ingest",
    title: "Request ingestion",
    short: "Arrivals enter with prompt tokens, output length, and optional SLO budgets.",
    body: "A trace supplies immutable requests: a unique ID, an integer arrival time in microseconds, prompt token IDs, a positive output length, an output-token hint for the router, and optional TTFT / TPOT / end-to-end budgets. The engine advances a min-heap of events in virtual time; equal-time arrivals enter a worker's FCFS queue in input order.",
    tradeoff: "Virtual time makes runs fully reproducible and decouples results from wall-clock noise, but it means service costs are modeled, not measured on a GPU.",
  },
  {
    id: "prefix",
    title: "Prefix identification",
    short: "Full prompt blocks are hashed into chained keys scoped by model/tenant identity.",
    body: "For block size B, each full block of B prompt tokens becomes a key chaining SHA-256 over the parent digest and the exact token IDs, rooted in model, tokenizer, adapter, and tenant identity. Reuse stops at the first absent full block. Partial blocks and generated output never match. This mirrors vLLM-style automatic prefix caching.",
    tradeoff: "Full-block matching is simple and safe against partial collisions, but block rounding can waste capacity and understate reuse for prompts that differ only in their last few tokens.",
  },
  {
    id: "router",
    title: "Routing decision",
    short: "A policy picks a worker from shared, delayed observations — never from ground truth.",
    body: "Each policy sees the same immutable request view (ID, arrival, prompt length, output hint, SLO) and per-worker observations: queue counts, decode progress, per-worker cost estimates, and prefix match plus occupancy from delivered cache metadata. The scheduled finish time and the realized KV allocation stay hidden in the simulator, preventing information leakage.",
    tradeoff: "Observation-only routing is realistic and leakage-free, but it forces the router to act on estimates and stale telemetry — exactly the regime the study probes.",
  },
  {
    id: "worker",
    title: "Worker state",
    short: "One replica: a bounded batch, an FCFS queue, and a private KV store.",
    body: "A worker carries active decodes forward and admits whole prefills into its remaining sequence slots at each iteration boundary. A long unchunked prefill can stall co-located decodes in the same iteration. Iteration duration follows a linear model: overhead + uncached prefill tokens × prefill rate + decode-equivalent steps × decode rate.",
    tradeoff: "Boundary admission with whole prefills is easy to reason about, but it omits chunked prefill (Sarathi-style) and can exaggerate prefill interference.",
  },
  {
    id: "inference",
    title: "Inference & completion",
    short: "First token on prefill completion; one decode token per later iteration.",
    body: "A prefill emits its first token at iteration completion; each active decode emits one more token. A fully cached prompt still pays one decode-equivalent step for its first token. Completed requests release their slots immediately. The engine records prefill-start, first-token, and completion timestamps per request.",
    tradeoff: "The additive first-token model is cheap and deterministic, but synthetic first-token cost and the absence of GPU saturation limit external validity.",
  },
  {
    id: "cache",
    title: "KV cache management",
    short: "Atomic reservation, pinning, LRU eviction, and delayed versioned telemetry.",
    body: "A cold request reserves ceil((prompt+output)/B) blocks. Matched blocks are pinned and a reservation only succeeds if the full remainder fits after evicting least-recently-released unpinned blocks. On first-token completion, prompt blocks become reusable. Workers publish versioned insert/evict deltas with occupancy, delivered to the router after a fixed delay; a crash advances the epoch and drops late packets.",
    tradeoff: "Conservative whole-request reservations prevent mid-flight capacity failures but amplify pressure and head-of-line blocking; delayed telemetry models real event propagation but enables stale-hit hotspots.",
  },
];

export const DEPTH_CARDS = [
  {
    title: "Engineering decisions",
    items: [
      "Virtual-time min-heap scheduler: the engine consumes zero randomness, so a seed + config replays byte-identically.",
      "Routing sees observation-only views; scheduled finish times and realized KV state are withheld to prevent benchmark leakage.",
      "Cache telemetry is versioned per worker epoch; discovery of a crash advances the epoch and drops stale packets.",
      "Policies are constructed fresh per replay so random streams and round-robin counters never leak across runs.",
    ],
  },
  {
    title: "Algorithmic complexity",
    items: [
      "Event loop: O(E log E) for E events (arrivals, iteration completions, cache deliveries, outages) via a binary heap.",
      "Prefix keying: O(prompt_tokens) per request to build chained block keys.",
      "Reservation / eviction: O(reused + evicted) per admission against an ordered LRU map.",
      "Routing: O(workers) per arrival; the adaptive policy is a constant-factor estimate per candidate.",
    ],
  },
  {
    title: "Failure scenarios & robustness",
    items: [
      "Seeded worker crash, delayed discovery, and cold restart with an emptied queue and cache.",
      "Until discovery the router may still pick a down worker from its last snapshot; such placements fail immediately.",
      "M9 ran 220 paired crash/control replays across 11 policies, 10 seeds, and two metadata delays.",
      "Cache-blind max-prefix was the clear outlier under outages; delayed metadata widened its goodput swing.",
    ],
  },
  {
    title: "Limitations",
    items: [
      "Additive linear latency omits GPU saturation, attention cost growth, and chunked prefill.",
      "Whole-request KV reservations and block rounding can overstate cache pressure.",
      "Synthetic traffic on one laptop-scale fleet; treat all numbers as simulation evidence, not real-fleet performance.",
      "Real vLLM calibration remains pending (no GPU in the locked environment).",
    ],
  },
];

export function methodologyHtml(m5, m6, m9) {
  const lat = m5.latency_model;
  return `
  <p>All measured charts are virtual-time simulation on a synthetic CPU model. No GPU
  numbers are claimed. Latency is additive and linear:
  <code>overhead + uncached_prefill × prefill_rate + decode_steps × decode_rate</code>.</p>
  <table>
    <tbody>
      <tr><th>Latency model</th><td>prefill ${lat.prefill_us_per_token} µs/token, decode ${lat.decode_us_per_token} µs/token, overhead ${lat.overhead_us} µs/iteration</td></tr>
      <tr><th>Block size</th><td>${m5.block_size_tokens} tokens/block</td></tr>
      <tr><th>Warm-up window</th><td>first ${(m5.warmup_us / 1000).toFixed(0)} ms excluded; cohort drained to completion</td></tr>
      <tr><th>M5 benchmark</th><td>${m5.rows.length} scenario×policy cells, ${m5.aggregation}. Source: <code>${m5.source}</code></td></tr>
      <tr><th>M6 study</th><td>tuned on 4 development seeds + 4 scenarios, frozen, evaluated on 12 held-out seeds; 95% intervals resample whole seeds (10,000 replicates). Selected fixed weight ${m6.selected_fixed_weight}; selected adaptive ${JSON.stringify(m6.selected_adaptive)}.</td></tr>
      <tr><th>M9 robustness</th><td>${m9.pairs} paired crash/control replays; arrival rate ${m9.config_summary.arrival_rate_rps} rps (${m9.config_summary.arrival_pattern}); outage ${(m9.config_summary.outage_duration_us/1000).toFixed(0)} ms; discovery ${(m9.config_summary.detection_delay_us/1000).toFixed(1)} ms.</td></tr>
      <tr><th>Runtime</th><td>CPython ${m5.python_version}; pure standard-library simulator</td></tr>
      <tr><th>SLO classes</th><td>interactive (TTFT 1800 / TPOT 180 / E2E 4200 µs) and batch (4500 / 320 / 12000 µs)</td></tr>
    </tbody>
  </table>
  <p>The M6 primary contrast (adaptive − tuned fixed-weight) was
  <strong>${m6.primary_adaptive_minus_fixed_rps.mean.toFixed(1)} rps</strong>
  [${m6.primary_adaptive_minus_fixed_rps.lower_95.toFixed(1)},
  ${m6.primary_adaptive_minus_fixed_rps.upper_95.toFixed(1)}] across 12 held-out seeds:
  adaptive did <em>not</em> beat the tuned fixed-weight comparator in this simulation.
  Nothing here is tuned to make KV-aware routing win.</p>`;
}

export const REPRO_COMMANDS = `uv sync --locked
uv run --locked pytest -q                       # 138 tests

# M5 paired benchmark (all 11 policies, same trace per scenario/seed)
uv run --locked kv-router benchmark --config configs/m5-smoke.json \\
  --output data/reproduction/m5-virtual.json

# M6 held-out study (tune, freeze, evaluate, plot)
uv run --locked kv-router study --config configs/m6-study.json \\
  --output data/reproduction/m6 --raw-output data/reproduction/m6-raw

# M9 worker-outage robustness (220 paired replays)
uv run --locked kv-router robustness --config configs/m9-faults.json \\
  --output data/reproduction/m9-robustness.json`;
