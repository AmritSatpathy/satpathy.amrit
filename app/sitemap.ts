import type { MetadataRoute } from "next";
import { navigation, projects, publishedCaseStudies } from "@/content";
import { publishedArticles } from "@/content/articles/registry";
import { publishedResearch } from "@/content/research/registry";

const SITE_URL = "https://satpathy-amrit.vercel.app";

/**
 * Sitemap covering top-level nav plus every published content detail route.
 * Draft content is excluded because it isn't in the published collections.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const paths = new Set<string>(["/", ...navigation.map((n) => n.href)]);

  paths.add("/lab/kv-aware-routing");
  for (const p of projects) paths.add(`/projects/${p.slug}`);
  for (const c of publishedCaseStudies) paths.add(`/experience/${c.slug}`);
  for (const a of publishedArticles) paths.add(`/writing/${a.meta.slug}`);
  for (const r of publishedResearch) paths.add(`/research/${r.meta.slug}`);

  return Array.from(paths).map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7
  }));
}
