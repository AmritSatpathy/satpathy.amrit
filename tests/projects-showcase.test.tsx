import { describe, it, expect, vi } from "vitest";
import { render, screen, within, act } from "@testing-library/react";

// Mock next/navigation for the role provider used by the explorer.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/projects",
  useSearchParams: () => new URLSearchParams()
}));

import { RoleProvider } from "@/components/role/role-provider";
import { ProjectsExplorer } from "@/components/projects/projects-explorer";
import { SHOWCASE_SLUGS, projects, isShowcaseSlug } from "@/content";

const SHOWCASE_TITLES: Record<string, string> = {
  "kv-router": "KV-Cache-Aware LLM Load Balancer",
  recommender: "Adaptive Multi-Stage Recommendation Engine",
  "transformer-engine": "Efficient Transformer Training Engine",
  "causal-ml": "Causal ML Treatment Optimization",
  "agentic-rag": "Evaluation-Driven Agentic RAG System"
};

async function renderExplorer() {
  let container!: HTMLElement;
  await act(async () => {
    container = render(
      <RoleProvider>
        <ProjectsExplorer />
      </RoleProvider>
    ).container;
  });
  return container;
}

describe("Projects showcase integration", () => {
  it("every showcase project exists in content with a showcase + github link", () => {
    for (const slug of SHOWCASE_SLUGS) {
      const p = projects.find((x) => x.slug === slug);
      expect(p, `project ${slug} present`).toBeTruthy();
      expect(p!.links?.showcase).toBe(`/projects/${slug}`);
      expect(p!.links?.github).toMatch(/^https:\/\/github\.com\/AmritSatpathy\//);
    }
  });

  it("renders all five showcase cards with the correct showcase route", async () => {
    const container = await renderExplorer();
    for (const slug of SHOWCASE_SLUGS) {
      const link = container.querySelector(`a[href="/projects/${slug}"]`);
      expect(link, `card link for ${slug}`).toBeTruthy();
    }
  });

  it("shows prominent 'Interactive Showcase' and 'Source Code' actions", async () => {
    await renderExplorer();
    const showcaseLabels = screen.getAllByText("Interactive Showcase →");
    expect(showcaseLabels.length).toBe(SHOWCASE_SLUGS.length);
    const sourceLinks = screen.getAllByText("Source Code");
    expect(sourceLinks.length).toBeGreaterThanOrEqual(SHOWCASE_SLUGS.length);
    // Source Code links open GitHub in a new tab.
    for (const a of sourceLinks) {
      const anchor = a.closest("a")!;
      expect(anchor.getAttribute("href")).toContain("github.com");
      expect(anchor.getAttribute("target")).toBe("_blank");
      expect(anchor.getAttribute("rel")).toContain("noopener");
    }
  });

  it("the Interactive Showcase label is itself a real link to the showcase", async () => {
    await renderExplorer();
    for (const label of screen.getAllByText("Interactive Showcase →")) {
      const anchor = label.closest("a");
      expect(anchor, "Interactive Showcase must be an anchor").toBeTruthy();
      expect(anchor!.getAttribute("href")).toMatch(/^\/projects\/[a-z0-9-]+$/);
      // It must be clickable, not pointer-events-none.
      expect(anchor!.className).not.toContain("pointer-events-none");
    }
  });

  it("shows the correct titles for the showcase projects", async () => {
    await renderExplorer();
    for (const slug of SHOWCASE_SLUGS) {
      expect(screen.getByText(SHOWCASE_TITLES[slug])).toBeTruthy();
    }
  });

  it("does not generate a Next detail route for showcase slugs", () => {
    // The dynamic route must exclude showcase slugs (served by rewrite).
    for (const slug of SHOWCASE_SLUGS) expect(isShowcaseSlug(slug)).toBe(true);
    expect(isShowcaseSlug("toxic-comment-classifier")).toBe(false);
  });
});
