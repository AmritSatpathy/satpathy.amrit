import type { ComponentType } from "react";
import type { ResearchNoteMeta } from "@/content/types";

/**
 * Research-note registry. Same pattern as articles. Notes appear on /research
 * and get a route at /research/<slug>. These are reading notes and
 * reproductions — nothing here claims unpublished or fabricated results.
 */

interface ResearchEntry {
  meta: ResearchNoteMeta;
  load: () => Promise<{ default: ComponentType }>;
}

export const researchEntries: ResearchEntry[] = [
  {
    meta: {
      slug: "attention-notes",
      title: "Notes: Attention Is All You Need",
      description:
        "Reading notes on the Transformer paper — scaled dot-product attention, why it parallelizes, and the connection to inference-time KV caching.",
      date: "2026-11-24",
      paperTitle: "Attention Is All You Need",
      paperAuthors: "Vaswani et al. (2017)",
      paperUrl: "https://arxiv.org/abs/1706.03762",
      relatedProjects: ["kv-aware-routing"],
      readingMinutes: 5,
      tags: ["transformers", "attention", "paper notes"]
    },
    load: () => import("./attention-notes.mdx")
  }
];

export const publishedResearch = researchEntries.filter((r) => !r.meta.draft);

export function researchEntryBySlug(slug: string): ResearchEntry | undefined {
  return publishedResearch.find((r) => r.meta.slug === slug);
}
