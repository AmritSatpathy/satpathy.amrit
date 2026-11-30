# Amrit Satpathy — Portfolio

Personal engineering and research platform. An experienced software engineer
building expertise at the intersection of scalable systems, machine learning,
and AI research.

Live: https://satpathy-amrit.vercel.app

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript 7
- Tailwind CSS v4 (CSS-first design tokens)
- MDX + KaTeX + Shiki for technical content
- Vitest for tests
- Deployed on Vercel

## Requirements

- **Node >= 20.9** (Next.js 16 requirement). If you use nvm: `nvm use 20`.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
```

## Build & test

```bash
npm run build    # type-checks and statically generates all routes
npm start        # serve the production build
npm test         # run the test suite (simulation engine, role logic)
```

## Project structure

- `app/` — routes (App Router). Pages are thin and compose components.
- `content/` — typed content layer; the single source of truth for all data,
  including MDX articles/research notes and their registries.
- `components/` — presentation (layout, home, projects, experience, case study,
  skills, lab, reading, command palette, theme, role, UI primitives).
- `lib/` — helpers and the deterministic simulation engine (`lib/sim/`).
- `tests/` — Vitest unit tests.

## Editing content

You almost never edit components to change what the site says. See
**CONTENT_GUIDE.md** for how to add projects, experience, case studies,
articles, research notes, lab simulations, skills, resumes, and to update the
Now page.

## Documentation

- `ARCHITECTURE.md` — architectural decisions and layout.
- `CONTENT_GUIDE.md` — how to add/update every kind of content.
- `IMPLEMENTATION_STATUS.md` — what's built, deferred, and known limitations.
- `CONTENT_GAPS.md` — information still needed (internal; not published).

## Features

- Role-based personalization (`?role=mle|research|scientist`, default general),
  persisted and shareable.
- Light / dark / system theme with no flash on load.
- Content-driven homepage, experience timeline with engineering case studies,
  and searchable/filterable projects with detail pages.
- Research & writing systems (MDX) with math (KaTeX), syntax highlighting,
  tables, reading time, and a reading-progress bar.
- Interactive **KV-aware LLM routing simulation** — a deterministic, tested
  engine with configurable strategies, live metrics, and strategy comparison.
- Evidence-based skills map linking capabilities to real work.
- Command palette (Ctrl/Cmd+K) with site-wide search.
- Printer-friendly resume page + PDF download.
- SEO: metadata, Open Graph image, JSON-LD, sitemap, robots.
- Accessibility: skip link, keyboard support, focus rings, ARIA, reduced-motion.
