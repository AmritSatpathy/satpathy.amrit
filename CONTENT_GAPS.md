# Content Gaps — information needed from Amrit

This file is **internal** and is not exposed through the website (it is a repo
markdown file, not a route). It lists information that is missing, provisional,
or needs your confirmation. Nothing here is invented in the live site; gaps are
left blank or flagged rather than filled with fabricated content.

## High priority

- [x] **Amazon SDE II end date.** Confirmed: Jun 2026. Applied to
      `content/experience.ts`.
- [ ] **NUS program dates.** Start date and expected graduation. Currently shown
      only as "In progress" in `content/education.ts`.

## Projects & case studies

- [ ] **Case study details.** `content/experience.ts` references case-study
      slugs (`logging-cost-optimization`, `payment-ml-pipeline`,
      `ticket-classification`). Phase 2 will build detail pages; each needs:
      problem, constraints, your individual contribution, generalized
      architecture (no confidential Amazon internals), alternatives, trade-offs,
      and verified impact.
- [ ] **Verified project results.** PUBG (~85% acc) and Toxic Comment (92% F1)
      figures came from the old site. Confirm, and add links to source
      repos/notebooks if public.
- [ ] **GitHub repo links** for any projects you want linked.

## Research & writing

- [ ] Any paper notes, reproductions, or writing you want published (the
      sections are built but intentionally empty — no filler).

## Role-specific resumes

- [x] Confirmed: only the general resume (the S3 1-pager) exists, and all roles
      fall back to it by design. If you later produce MLE / Research /
      Applied-Science variants, add their URLs as `resumeUrl` per role in
      `content/roles.ts`.

## About / personal

- [ ] Personal interests, motivations, or hobbies you want on the About page.
      Deliberately omitted rather than invented.

## Academic

- [ ] NUS coursework list (`content/education.ts` -> `coursework: []`).
- [ ] Any academic projects or milestones to surface.

## Assets / SEO

- [x] Open Graph social share image — generated at build
      (`app/opengraph-image.tsx`) from the name/tagline. Replace with a custom
      design if you prefer.
- [ ] Confirm the canonical production URL (currently
      `https://satpathy-amrit.vercel.app`). If it changes, update `SITE_URL` in
      `app/layout.tsx`, `app/sitemap.ts`, and `app/robots.ts`.

## Optional features (deferred, need your go-ahead)

- [ ] **GitHub integration** — show selected public repos. Needs no API key for
      basic public data but has rate limits; would add caching + fallback. Tell
      me which repos to feature.
- [ ] **"Ask my portfolio" assistant** — explicitly optional; left out to avoid
      API keys/cost. The static search index is in place if you later want it.
- [ ] **More case studies** — the High-availability and Payment-ML studies are
      drafts (hidden). They need verified, non-confidential detail to publish.
