import {
  navigation,
  projects,
  publishedCaseStudies,
  skillGroups,
  experience
} from "@/content";
import { publishedArticles } from "@/content/articles/registry";
import { publishedResearch } from "@/content/research/registry";
import { RESUME_URL } from "@/content/profile";

export type SearchKind =
  | "page"
  | "project"
  | "case-study"
  | "article"
  | "research"
  | "skill"
  | "experience"
  | "action";

export interface SearchItem {
  id: string;
  title: string;
  subtitle?: string;
  kind: SearchKind;
  href: string;
  external?: boolean;
  keywords: string;
}

/**
 * A static, client-side search index built from content. No server or external
 * service. Used by the command palette and any search UI. Rebuilt once per
 * session import; content is small enough that this is cheap.
 */
export function buildSearchIndex(): SearchItem[] {
  const items: SearchItem[] = [];

  for (const n of navigation) {
    items.push({
      id: `page:${n.href}`,
      title: n.label,
      kind: "page",
      href: n.href,
      keywords: n.label.toLowerCase()
    });
  }

  for (const p of projects) {
    items.push({
      id: `project:${p.slug}`,
      title: p.title,
      subtitle: "Project",
      kind: "project",
      href: `/projects/${p.slug}`,
      keywords: `${p.title} ${p.summary} ${p.technologies.join(" ")} ${p.category}`.toLowerCase()
    });
  }

  for (const c of publishedCaseStudies) {
    items.push({
      id: `case:${c.slug}`,
      title: c.title,
      subtitle: "Case study",
      kind: "case-study",
      href: `/experience/${c.slug}`,
      keywords: `${c.title} ${c.summary ?? ""} ${c.technologies.join(" ")}`.toLowerCase()
    });
  }

  for (const a of publishedArticles) {
    items.push({
      id: `article:${a.meta.slug}`,
      title: a.meta.title,
      subtitle: "Article",
      kind: "article",
      href: `/writing/${a.meta.slug}`,
      keywords: `${a.meta.title} ${a.meta.description} ${a.meta.tags.join(" ")}`.toLowerCase()
    });
  }

  for (const r of publishedResearch) {
    items.push({
      id: `research:${r.meta.slug}`,
      title: r.meta.title,
      subtitle: "Research note",
      kind: "research",
      href: `/research/${r.meta.slug}`,
      keywords: `${r.meta.title} ${r.meta.description} ${r.meta.tags.join(" ")} ${r.meta.paperTitle ?? ""}`.toLowerCase()
    });
  }

  for (const g of skillGroups) {
    for (const s of g.skills) {
      items.push({
        id: `skill:${s}`,
        title: s,
        subtitle: `Skill · ${g.label}`,
        kind: "skill",
        href: "/skills",
        keywords: `${s} ${g.label}`.toLowerCase()
      });
    }
  }

  for (const company of experience) {
    items.push({
      id: `exp:${company.company}`,
      title: company.company,
      subtitle: "Experience",
      kind: "experience",
      href: "/experience",
      keywords: `${company.company} ${company.roles.map((r) => r.title).join(" ")}`.toLowerCase()
    });
  }

  items.push({
    id: "action:resume",
    title: "Download resume",
    subtitle: "Action",
    kind: "action",
    href: RESUME_URL,
    external: true,
    keywords: "resume cv download pdf"
  });

  return items;
}

/** Simple substring/token ranking. Keeps the dependency surface at zero. */
export function searchItems(index: SearchItem[], query: string): SearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return index.filter((i) => i.kind === "page" || i.kind === "action");
  const tokens = q.split(/\s+/);
  return index
    .map((item) => {
      const hay = `${item.title.toLowerCase()} ${item.keywords}`;
      let score = 0;
      for (const t of tokens) {
        if (!hay.includes(t)) return { item, score: -1 };
        if (item.title.toLowerCase().startsWith(t)) score += 3;
        else if (item.title.toLowerCase().includes(t)) score += 2;
        else score += 1;
      }
      return { item, score };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item)
    .slice(0, 20);
}
