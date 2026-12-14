import type { Project } from "./types";

/**
 * Projects. Add a new entry here and it automatically appears in listings,
 * filters, search, and (if a detail page exists) links through. Older work is
 * marked `status: "archived"` rather than deleted.
 *
 * `relevance` drives role-based ordering. `featured` surfaces a project on the
 * homepage. `links.showcase` points to an internal interactive static showcase
 * served from public/projects/<slug>/.
 *
 * Descriptions are drawn from each project's own documentation and preserve its
 * honesty caveats (e.g. measured-vs-illustrative distinctions). Nothing is
 * fabricated.
 */

const GH = "https://github.com/AmritSatpathy";

/**
 * Slugs served by a static interactive showcase under public/projects/<slug>/
 * (via next.config rewrites), NOT by the app/projects/[slug] detail route.
 * The dynamic route excludes these so the two never collide.
 */
export const SHOWCASE_SLUGS = [
  "kv-router",
  "recommender",
  "transformer-engine",
  "causal-ml",
  "agentic-rag"
] as const;

export function isShowcaseSlug(slug: string): boolean {
  return (SHOWCASE_SLUGS as readonly string[]).includes(slug);
}

export const projects: Project[] = [
  {
    title: "KV-Cache-Aware LLM Load Balancer",
    slug: "kv-router",
    summary:
      "A CPU-only simulator studying when an LLM inference router should trade KV-cache prefix reuse for lower worker congestion under latency budgets, delayed cache telemetry, and worker outages.",
    description:
      "A browser port of the project's Python engine, routing policies, KV allocator, and metric contract, validated against deterministic Python fixtures (620 checks across 10 policies, 0 failures). Includes a live simulation playground, an 11-policy comparison, and genuine measured benchmark results — which honestly show the adaptive heuristic losing to a tuned fixed-weight baseline in the held-out study.",
    category: "ml-systems",
    kind: "experiment",
    technologies: ["LLM inference", "KV caching", "Load balancing", "Simulation", "JavaScript"],
    start: "2026",
    status: "completed",
    featured: true,
    relevance: { general: 92, mle: 98, research: 88, scientist: 78 },
    links: {
      showcase: "/projects/kv-router",
      github: `${GH}/KV-Cache-Aware-LLM-Load-Balancer`
    }
  },
  {
    title: "Adaptive Multi-Stage Recommendation Engine",
    slug: "recommender",
    summary:
      "A CPU video recommendation cascade (KuaiRand) running genuine two-tower retrieval and MMR re-ranking live in the browser against the real trained embeddings, with a multi-stage funnel and the project's offline evaluation results.",
    description:
      "Live, in-browser two-tower cosine retrieval and a faithful MMR re-ranking port run against the real float32 item embeddings (top-10 IDs match the Python FAISS search; cosine agrees to ~5e-7). Precomputed stages (user encoder, LightGBM ranking, evaluation metrics) are clearly labelled and pinned by SHA-256 to frozen Python runs.",
    category: "ml-systems",
    kind: "experiment",
    technologies: ["Recommenders", "Two-tower retrieval", "MMR", "Embeddings", "JavaScript"],
    start: "2026",
    status: "completed",
    featured: true,
    relevance: { general: 85, mle: 90, research: 78, scientist: 88 },
    links: {
      showcase: "/projects/recommender",
      github: `${GH}/Adaptive-Multi-Stage-Recommendation-Engine`
    }
  },
  {
    title: "Efficient Transformer Training Engine",
    slug: "transformer-engine",
    summary:
      "A decoder-only Transformer training engine with an architecture explorer, a faithful attention playground (MHA/GQA/MQA, RoPE), a resource calculator, and measured results from budget studies.",
    description:
      "A browser port of the reference scaled dot-product attention validated against float64 PyTorch fixtures (max abs diff ≈ 1e-16). Parameter/FLOP/memory figures are labelled theoretical estimates with formula tooltips; the performance dashboard and ablation explorer present measured results and exact paired deltas from the M10 budget studies, with full provenance.",
    category: "ml-systems",
    kind: "research",
    technologies: ["Transformers", "Attention", "GQA/MQA", "RoPE", "Training", "JavaScript"],
    start: "2026",
    status: "completed",
    featured: true,
    relevance: { general: 82, mle: 88, research: 95, scientist: 80 },
    links: {
      showcase: "/projects/transformer-engine",
      github: `${GH}/Efficient-Transformer-Training-Engine`
    }
  },
  {
    title: "Causal ML Treatment Optimization",
    slug: "causal-ml",
    summary:
      "Uncertainty-aware causal ML for budget-constrained treatment optimization, separating synthetic educational simulation, validated browser calculations, and genuine frozen experimental evidence.",
    description:
      "A browser port of the repository's structural data-generating process for live educational simulation, with the allocation solver and estimators validated against deterministic Python fixtures. Genuine aggregate evidence and row-aligned diagnostic predictions are exported from the repository's saved experiments and kept visually distinct from the illustrative material.",
    category: "machine-learning",
    kind: "research",
    technologies: ["Causal inference", "Uplift modeling", "Optimization", "Uncertainty", "JavaScript"],
    start: "2026",
    status: "completed",
    featured: true,
    relevance: { general: 80, mle: 78, research: 92, scientist: 95 },
    links: {
      showcase: "/projects/causal-ml",
      github: `${GH}/Causal-ML-Treatment-Optimization`
    }
  },
  {
    title: "Evaluation-Driven Agentic RAG System",
    slug: "agentic-rag",
    summary:
      "A browser showcase of an evaluation-driven agentic RAG pipeline — LangGraph orchestration, hybrid retrieval, reranking, MCP tools, and offline evaluation — with live BM25/chunking and recorded execution replays.",
    description:
      "The BM25 playground and chunking tools perform real in-browser computation; the chat interface replays genuine recorded runs from the Python pipeline (not live LLM inference). Every data point is tagged with provenance (actual / synthetic / illustrative / unavailable), and the data-driven design lets genuine evaluation results and traces be added later without rebuilding the UI. Milestones M0–M9 complete (M9 a pilot); M10–M13 planned.",
    category: "applied-ai",
    kind: "research",
    technologies: ["RAG", "BM25", "Reranking", "LangGraph", "Evaluation", "JavaScript"],
    start: "2026",
    status: "in-progress",
    featured: true,
    relevance: { general: 83, mle: 85, research: 90, scientist: 88 },
    links: {
      showcase: "/projects/agentic-rag",
      github: `${GH}/Evaluation-Driven-Agentic-RAG-System`
    }
  },

  {
    title: "Toxic Comment Classifier",
    slug: "toxic-comment-classifier",
    summary:
      "LSTM and Bi-GRU models on Kaggle toxicity data using word embeddings and dropout regularization.",
    description:
      "Achieved a 92% F1-score on the Kaggle toxic-comment dataset using recurrent architectures with pretrained embeddings.",
    category: "archived",
    kind: "academic",
    technologies: ["Python", "Keras", "LSTM", "Bi-GRU", "NLP"],
    start: "Feb 2020",
    updated: "Jul 2020",
    status: "archived",
    relevance: { general: 35, mle: 40, research: 45, scientist: 45 }
  },
  {
    title: "PUBG Win Predictor",
    slug: "pubg-win-predictor",
    summary:
      "Classical ML models (Logistic Regression, Naive Bayes, SVM) predicting win probability from PUBG match data.",
    description:
      "Reached ~85% accuracy after hyperparameter tuning across several classical models.",
    category: "archived",
    kind: "personal",
    technologies: ["Python", "Scikit-learn", "SVM", "Logistic Regression"],
    start: "Dec 2018",
    updated: "Feb 2019",
    status: "archived",
    relevance: { general: 25, mle: 30, research: 25, scientist: 35 }
  }
];
