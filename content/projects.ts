import type { Project } from "./types";

/**
 * Projects. Add a new entry here and it automatically appears in listings,
 * filters, search, and (if a detail page exists) links through. Older work is
 * marked `status: "archived"` rather than deleted.
 *
 * `relevance` drives role-based ordering. `featured` surfaces a project on the
 * homepage. Only facts from the existing site/resume are used; results that
 * are not verified are left out rather than invented.
 */

export const projects: Project[] = [
  {
    title: "KV-aware LLM request routing (simulation)",
    slug: "kv-aware-routing",
    summary:
      "An interactive, browser-based simulation comparing request-routing strategies for LLM inference — round robin, least-loaded, and prefix-cache-aware.",
    description:
      "An educational simulation (not a production load balancer) that models how routing strategy affects prefix-cache hit rate, queue length, throughput, and tail latency across GPU workers.",
    category: "ml-systems",
    kind: "experiment",
    technologies: ["TypeScript", "Simulation", "LLM inference", "Caching"],
    start: "2026",
    status: "in-progress",
    featured: true,
    relevance: { general: 85, mle: 95, research: 80, scientist: 70 },
    links: { demo: "/lab/kv-aware-routing" }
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
