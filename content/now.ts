import type { NowPage } from "./types";

/**
 * The /now page. Update `updated` and the entries periodically. Initialized
 * from confirmed facts (NUS master's, ML-systems and LLM-routing exploration).
 * Do not add unverified claims here.
 */

export const now: NowPage = {
  updated: "2026-11-30",
  entries: [
    {
      heading: "Studying",
      items: [
        "Master's in Data Science & Machine Learning at NUS.",
        "Foundations: statistics, optimization, and deep learning."
      ]
    },
    {
      heading: "Building",
      items: [
        "An interactive lab demonstrating KV-cache-aware LLM request routing.",
        "A content-driven rebuild of this portfolio as an extensible platform."
      ]
    },
    {
      heading: "Researching",
      items: [
        "Efficient LLM inference: caching, routing, and batching trade-offs."
      ]
    },
    {
      heading: "Exploring",
      items: [
        "ML / research-engineering internships.",
        "University research collaborations."
      ]
    }
  ]
};
