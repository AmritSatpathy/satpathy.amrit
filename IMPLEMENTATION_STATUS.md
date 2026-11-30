# Implementation Status

Living document tracking what is built, what is deferred, and known limitations.

## Environment

- **Runtime:** Next.js 16.4.6 (App Router, Turbopack), React 19, TypeScript 7.
- **Styling:** Tailwind CSS v4 (CSS-first `@theme` tokens in `app/globals.css`).
- **Content:** MDX (`@next/mdx`) with `remark-gfm`, `remark-math`,
  `rehype-katex`, `rehype-slug`, `rehype-pretty-code` (Shiki).
- **Tests:** Vitest.
- **Node:** requires >= 20.9; local nvm (Node 20.20.2) used for all commands.

## Verification performed (actually executed)

- `npm run build` — type-checks and statically generates **26 routes**
  (pages + SSG detail routes + sitemap/robots/OG image). Passes.
- `npm test` — **25 tests pass** (RNG, prefix cache incl. edge cases, sim
  engine determinism/edge cases/strategy behaviour, role logic).
- Dev server: every route returns HTTP 200; MDX math (KaTeX), GFM tables, and
  Shiki code blocks render; OG image serves as PNG; sitemap/robots serve;
  JSON-LD present; `?role=` works.
- `npm audit`: Next bumped to 16.4.6 (0 Next vulnerabilities). A few low-sev
  advisories remain in transitive dev tooling (MDX/Shiki chain); none affect
  the production bundle.

## Phase 1 — Foundation (COMPLETE)

Content architecture, design tokens, light/dark/system theme (no flash),
role-based personalization core, navbar/footer, homepage redesign, base route
pages, SEO (metadata/OG/sitemap/robots/404), a11y baseline.

## Phase 2 — Professional portfolio (COMPLETE)

- Engineering **case study** system (`content/case-studies.ts`) with a
  render-only-populated-sections template and a responsive, accessible
  **architecture diagram** component. Two published studies
  (logging cost optimization, ticket classification); two drafts excluded from
  production.
- **Project detail pages** (`/projects/[slug]`) driven by optional
  `content/project-details.ts`; sections render only when present.
- **Skills-to-evidence** map (`/skills`): pick a skill, see the experience /
  case studies / projects / coursework that back it. No proficiency bars.
  Accessible list-based interaction.
- **Resume management:** printer-friendly `/resume` built from content + print
  stylesheet + PDF download. Role-specific resumes fall back to the general one.
- Impact metrics link to real published case studies.

## Phase 3 — Research & writing (COMPLETE)

- MDX pipeline with KaTeX math, GFM tables, and Shiki syntax highlighting.
- **Writing** (`/writing`, `/writing/[slug]`) and **Research** (`/research`,
  `/research/[slug]`) systems driven by typed registries; reading time, tags,
  reading-progress bar, table-of-contents anchors (via `rehype-slug`).
- Seed content: one article (prefix caching) and one paper-notes entry
  (Transformer) — reading notes, explicitly not a fabricated reproduction.
- **Client-side search index** (`lib/search-index.ts`) across all content.

## Phase 4 — Interactive functionality (COMPLETE)

- **KV-aware routing simulation**: a deterministic, seeded, discrete-time
  engine (`lib/sim/`) fully decoupled from the UI and unit-tested. Strategies:
  round robin, random, least-loaded, prefix-cache-aware, hybrid. Configurable
  workers, load, prefix similarity/length, cache capacity, eviction (LRU/LFU),
  prefill/decode costs, affinity. Live metrics (cache hit rate, queue, latency,
  P95, throughput, utilization, imbalance, prefill saved), worker visualization,
  strategy comparison table, example scenarios, play/pause/step/reset/speed,
  reproducible seed, documented assumptions. Lazy-loaded; clearly labelled as a
  simulation, not a real benchmark.
- **Command palette** (Ctrl/Cmd+K): keyboard-navigable, accessible dialog over
  the search index, plus a navbar trigger.

## Phase 5 — QA (COMPLETE for current scope)

- Structured data (JSON-LD Person), dynamic OG image, enriched sitemap covering
  all published detail routes, `data-scroll-behavior` fix.
- Accessibility: semantic landmarks, skip link, focus-visible rings, ARIA on
  nav/controls/dialog/progress, reduced-motion handling, keyboard support,
  accessible SVG/diagram descriptions.
- Tests cover the simulation engine and role logic. Link integrity verified
  (no dead internal links). Build + tests pass.

## Deferred / optional (not blocking)

- **GitHub integration** (optional per brief): not implemented. Would need a
  cached, keyless fetch of public repos with graceful fallback; deferred to
  avoid rate-limit/complexity for little gain. Social links already point to the
  GitHub profile.
- **"Ask my portfolio" assistant** (explicitly optional): architecture leaves
  room (static search index exists) but no LLM integration, by design — no keys,
  no recurring cost.
- **More case studies / project details**: drafts exist for HA and payment-ML;
  they need verified, non-confidential detail (see CONTENT_GAPS.md).
- **Lighthouse run**: not executed in this environment (no headless browser).
  The app is static-generated, fonts use `next/font`, the heavy lab is
  lazy-loaded, and images are avoided — all aligned with high scores, but the
  score itself was not measured here.

## Known limitations

- Role personalization applies client-side after hydration; SSR HTML shows the
  default role (intentional for static export; SEO-safe).
- A few low-severity advisories remain in dev-only MDX/Shiki transitive deps.
- Reading time is author-set per entry (not computed from source at build).
