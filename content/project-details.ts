import type { ProjectDetail } from "./types";

/**
 * Optional deep-dive content per project, keyed by slug. Only projects with an
 * entry here get a detail page; sections render only when present. Results use
 * verified figures from the existing site/resume.
 */

export const projectDetails: Record<string, ProjectDetail> = {
  "kv-aware-routing": {
    slug: "kv-aware-routing",
    overview:
      "An interactive, browser-based simulation that compares request-routing strategies for LLM inference and shows how each affects prefix-cache hit rate, queue length, throughput, and tail latency.",
    motivation:
      "When serving LLMs across many workers, where you send a request matters: routing a prompt to a worker that already holds its prefix in the KV cache skips recomputation. This lab makes that trade-off tangible.",
    problem:
      "Compare round robin, random, least-loaded, prefix-cache-aware, and hybrid routing under configurable load, prefix similarity, and cache capacity.",
    methodology:
      "A deterministic discrete-event simulation (seeded RNG) models workers, queues, per-worker LRU/LFU prefix caches, and prefill/decode costs. Metrics are computed from the same engine that drives the visualization — no values are faked for effect.",
    limitations: [
      "This is an educational simulation, not a production load balancer or a real GPU benchmark.",
      "Costs are relative and illustrative; they are not calibrated to any specific hardware."
    ],
    futureWork: [
      "Add continuous batching and scheduling to the model.",
      "Compare against a trace-driven workload."
    ],
    reproducibility:
      "Every run is reproducible from its seed and parameters. The simulation engine is unit-tested independently of the UI."
  },
  "toxic-comment-classifier": {
    slug: "toxic-comment-classifier",
    overview:
      "Recurrent models (LSTM, Bi-GRU) for multi-label toxicity classification on the Kaggle dataset.",
    methodology:
      "Pretrained word embeddings with dropout regularization; recurrent encoders for sequence modelling.",
    results: [{ metric: "F1-score", value: "92%" }]
  },
  "pubg-win-predictor": {
    slug: "pubg-win-predictor",
    overview:
      "Classical ML models predicting win probability from PUBG match features.",
    methodology:
      "Compared Logistic Regression, Naive Bayes, and SVM; tuned hyperparameters.",
    results: [{ metric: "Accuracy", value: "~85%", note: "after tuning" }]
  }
};

export function projectDetailBySlug(slug: string): ProjectDetail | undefined {
  return projectDetails[slug];
}
