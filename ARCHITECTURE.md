# Architecture

## Stack & rationale

- **Next.js 16 (App Router) + React 19 + TypeScript 7.** Kept the existing
  stack — a framework migration wasn't justified. App Router gives static
  generation, file-based routing, and first-class metadata/SEO.
- **Tailwind CSS v4 (CSS-first).** Design tokens live in `app/globals.css`
  under `@theme`; there is no JS Tailwind config (v4 doesn't use one). Semantic
  color tokens (`bg`, `surface`, `ink`, `accent`, …) are defined as CSS vars and
  swapped by a `.dark` class on `<html>`, so every utility is theme-aware.
- **No heavy UI framework.** Primitives are hand-rolled and small; dependencies
  are added per phase only when a feature needs them (MDX/KaTeX/charts land with
  the research and lab phases).

## Directory layout

```
app/                     # Routes (App Router). Pages are thin; they compose
  layout.tsx             #   components and read from content/.
  page.tsx               # Homepage
  <route>/page.tsx       # One folder per route
  sitemap.ts, robots.ts  # SEO
content/                 # Typed content layer (the source of truth)
  types.ts               #   All content interfaces
  profile.ts             #   Personal info, nav, social, focus areas
  experience.ts          #   Career + impact metrics
  projects.ts            #   Projects (drives listing/filter/search)
  skills.ts, education.ts, now.ts, roles.ts
  index.ts               #   Barrel + role-aware selectors
components/              # Presentation
  layout/                #   Navbar, footer, page header, in-development
  home/                  #   Homepage sections
  projects/              #   Project card + explorer
  experience/            #   Timeline
  role/                  #   RoleProvider + RoleSelector
  theme/                 #   ThemeProvider + script + toggle
  ui/                    #   Button, primitives (Section, Card, Tag, …)
  providers.tsx          #   Client provider tree (theme + role)
lib/                     # Small framework-agnostic helpers (cn)
```

## Content/presentation separation

Components never hardcode portfolio data. They import from `@/content` and, for
anything role-dependent, call a **selector** (`projectsForRole`,
`featuredProjectsForRole`, `focusAreasForRole`) so pages stay declarative and
ordering logic has one home. Adding content means editing `content/` only.

## Role personalization

`RoleProvider` (client) resolves the active role with precedence **URL
(`?role=`) > localStorage > default (general)**, keeps the query string in sync
(via `router.replace`, so history isn't polluted), and persists the choice.
Role changes emphasis/ordering/summary/resume — never the underlying facts.

## Theming

`ThemeScript` runs before paint to set `.dark` from stored/system preference
(no flash). `ThemeProvider` then syncs React state and follows system changes in
`system` mode. Preference is persisted under `localStorage["theme"]`.

## Content systems (MDX)

Articles and research notes are MDX files registered in typed registries
(`content/articles/registry.ts`, `content/research/registry.ts`). A registry
entry pairs `meta` with a dynamic `import()` of the `.mdx` body, so listings,
routes (`generateStaticParams`), search, and tags all derive from one place.
Case studies and project detail content are plain typed data that render only
their populated sections. MDX is configured in `next.config.mjs`; because Next
16 uses Turbopack, MDX plugins are referenced by **string package name** (not
imported functions) so their options stay serializable.

## Simulation engine (`lib/sim/`)

The KV-aware routing simulation is deliberately split from its UI:

- `rng.ts` — seeded, deterministic PRNG (mulberry32).
- `prefix-cache.ts` — per-worker LRU/LFU cache with deterministic tie-breaks.
- `engine.ts` — a discrete-time `Simulation` whose single `step()` method is the
  only processing path (the UI animates it; `runToCompletion()` loops it). Given
  a config it always produces identical results.
- `types.ts` — public config/metric/snapshot types.

The engine imports nothing from React and is unit-tested under `tests/`. The
visualization (`components/lab/`) consumes it via the `useSimulation` hook and
is lazy-loaded so it never affects initial page weight.

## Search & command palette

`lib/search-index.ts` builds a static client-side index from content. The
command palette (`components/command-palette/`) is mounted once in the provider
tree, opens on Ctrl/Cmd+K (or a navbar button that dispatches a window event),
and is a keyboard-navigable accessible dialog.

## Conventions

- Server components by default; `"use client"` only where interaction/context is
  needed (providers, role/theme-aware sections, explorer, lab, palette).
- Optional content fields degrade gracefully (a missing section renders nothing,
  never an error). `draft: true` excludes content from production everywhere.
- Accessibility is built in: skip link, semantic landmarks, `focus-visible`
  rings, ARIA on controls/dialog/progress, reduced-motion support, accessible
  descriptions for SVG diagrams.
- Heavy interactive work is lazy-loaded; the homepage stays light.
