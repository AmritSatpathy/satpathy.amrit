# Content Guide

All site content lives in `content/` as typed TypeScript. Edit data there; you
should rarely need to touch components. Types are in `content/types.ts`.

## Add a project

Append an entry to the `projects` array in `content/projects.ts`:

```ts
{
  title: "My Project",
  slug: "my-project",          // unique, URL-safe
  summary: "One-line summary.",
  description: "Longer description (optional).",
  category: "ml-systems",      // see ProjectCategory in types.ts
  kind: "personal",            // professional | personal | academic | research | experiment
  technologies: ["TypeScript", "PyTorch"],
  start: "2026",
  status: "in-progress",       // concept | in-progress | experimental | completed | archived
  featured: true,              // show on the homepage
  relevance: { general: 70, mle: 90, research: 60, scientist: 60 },
  links: { github: "https://…", demo: "/lab/…" }
}
```

It automatically appears in the projects listing, filters, and search, and (if
`featured`) on the homepage. `relevance` drives role-based ordering. Archive old
work by setting `status: "archived"` and `category: "archived"` — don't delete.

## Add / edit experience

Edit `content/experience.ts`. A company has `roles[]`; each role has
`highlights`, `technologies`, optional `summary`, and an optional `caseStudy`
slug. Leave `end` absent/`null` for a current role (renders "Present").

Impact metrics shown on the homepage are the `impactMetrics` array in the same
file. Keep them to **verified** numbers; add an `href` to link a metric.

## Add a focus area / change role emphasis

- Focus areas: `focusAreas` in `content/profile.ts`.
- Which areas a role surfaces, and the role's summary: `content/roles.ts`.
- Add a role-specific resume: set `resumeUrl` on that role in `content/roles.ts`
  (otherwise it falls back to the general resume `RESUME_URL`).

## Update the Now page

Edit `content/now.ts`: bump `updated` and edit `entries`. The homepage shows a
3-item preview automatically.

## Update skills / education

`content/skills.ts` (group skills; mark `developing: true` for areas you're
building up) and `content/education.ts` (set `coursework: [...]`).

## Navigation & profile

`content/profile.ts`: `navigation` (`primary: true` shows in the navbar; others
appear in the footer/palette), `social` links, and the `profile` object
(name, tagline, intro, contact, `resumeUrl`).

## Add a technical article

1. Create `content/articles/<slug>.mdx` with the article body (Markdown + MDX).
   Math uses `$inline$` / `$$block$$` (KaTeX); fenced code blocks are
   syntax-highlighted; GFM tables work.
2. Register it in `content/articles/registry.ts`:

```ts
{
  meta: {
    slug: "my-article",
    title: "Title",
    description: "One-line description.",
    date: "2026-12-01",
    category: "ml-infrastructure", // see ArticleCategory
    readingMinutes: 6,
    tags: ["llm", "systems"]
  },
  load: () => import("./my-article.mdx")
}
```

It then appears on `/writing`, gets a route at `/writing/<slug>`, and is added
to search automatically. Set `draft: true` in `meta` to keep it out of
production.

## Add a research note

Same pattern under `content/research/`: create `<slug>.mdx` and register it in
`content/research/registry.ts`. Research `meta` also supports `paperTitle`,
`paperAuthors`, `paperUrl`, and `relatedProjects`. Keep notes honest — reading
notes and reproductions only, no fabricated results.

## Add an engineering case study

Append to `content/case-studies.ts`. Every narrative section is optional and
renders only when populated, so partial studies are fine. Use `draft: true` to
hide one until it's ready. Architecture diagrams are described declaratively
(`nodes` + `edges`); the diagram component lays them out. Never include
confidential internals.

## Add a project detail deep-dive

Add an entry to `content/project-details.ts` keyed by the project slug. Only
projects with an entry render the extra sections (overview, methodology,
results, limitations, …). Everything is optional.

## Add a lab simulation

The simulation engine lives in `lib/sim/` as pure, testable logic. To add a new
lab: build its engine under `lib/sim/`, add tests under `tests/`, build a
`"use client"` visualization under `components/lab/`, and add a route under
`app/lab/<slug>/` (lazy-load the heavy client component with `next/dynamic`).
Register the lab in the `labs` array in `app/lab/page.tsx`.

## Link skills to evidence

Add/extend entries in `content/skill-evidence.ts` to connect a skill to the
experience, case studies, projects, and coursework that back it. Skills without
an entry still render; they simply show no linked evidence.

## Verify before shipping

```bash
# uses Node 20 via nvm
npm run build        # type-checks + static-generates all routes
npm run dev          # local preview at http://localhost:3000
```
