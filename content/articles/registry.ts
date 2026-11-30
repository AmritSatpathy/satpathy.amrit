import type { ComponentType } from "react";
import type { ArticleMeta } from "@/content/types";

/**
 * Article registry. Add an entry here (metadata + a dynamic import of the MDX
 * body) and the article automatically appears in listings, tags, search, and
 * gets a route at /writing/<slug>. `draft: true` hides it from production.
 */

interface ArticleEntry {
  meta: ArticleMeta;
  load: () => Promise<{ default: ComponentType }>;
}

export const articleEntries: ArticleEntry[] = [
  {
    meta: {
      slug: "prefix-caching",
      title: "Prefix caching and why LLM request routing is a cache decision",
      description:
        "Why prompt prefill dominates many LLM requests, how prefix caching reuses it, and why that turns load balancing into a caching problem.",
      date: "2026-11-20",
      category: "ml-infrastructure",
      readingMinutes: 4,
      tags: ["LLM inference", "caching", "distributed systems"]
    },
    load: () => import("./prefix-caching.mdx")
  }
];

export const publishedArticles = articleEntries.filter((a) => !a.meta.draft);

export function articleEntryBySlug(slug: string): ArticleEntry | undefined {
  return publishedArticles.find((a) => a.meta.slug === slug);
}
