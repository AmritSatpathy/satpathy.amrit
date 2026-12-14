import type { ProjectDetail } from "./types";

/**
 * Optional deep-dive content per project, keyed by slug. Only projects with an
 * entry here get a detail page; sections render only when present. Results use
 * verified figures from the existing site/resume.
 */

export const projectDetails: Record<string, ProjectDetail> = {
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
