import { describe, it, expect } from "vitest";
import {
  topHighlights,
  relevantExperienceByRole,
  relevantExperienceForRole
} from "@/content";
import { roles } from "@/content/roles";
import { featuredProjectsForRole } from "@/content";
import type { RoleId } from "@/content/types";

const ALL_ROLES: RoleId[] = ["general", "mle", "research", "scientist"];

describe("Role-aware homepage content", () => {
  it("defines exactly four selectable roles with distinct summaries", () => {
    const summaries = ALL_ROLES.map((r) => roles[r].summary);
    expect(new Set(summaries).size).toBe(4);
    for (const r of ALL_ROLES) {
      expect(roles[r].summary.length).toBeGreaterThan(40);
      expect(roles[r].shortLabel.length).toBeGreaterThan(0);
    }
  });

  it("shows exactly four headline metrics for all roles", () => {
    expect(topHighlights.length).toBe(4);
    for (const m of topHighlights) {
      expect(m.value.length).toBeGreaterThan(0);
      expect(m.label.length).toBeGreaterThan(0);
      if (m.href) expect(m.href.startsWith("/experience")).toBe(true);
    }
  });

  it("provides role-specific relevant experience, differing by role", () => {
    for (const r of ALL_ROLES) {
      const items = relevantExperienceForRole(r);
      expect(items.length).toBeGreaterThan(0);
      for (const it of items) {
        expect(it.title.length).toBeGreaterThan(3);
        expect(it.description.length).toBeGreaterThan(20);
        expect(it.caseStudy.length).toBeGreaterThan(0);
        expect(["SDE II", "SDE I", "SDE Intern"]).toContain(it.roleTitle);
      }
      // Every role's résumé includes the intern ticket-classification bullet.
      expect(items.some((it) => it.roleTitle === "SDE Intern")).toBe(true);
    }
    // Roles share some résumé bullets (e.g. the SDE II work) but the overall
    // set differs between roles.
    const titleSet = (r: RoleId) =>
      relevantExperienceByRole[r].map((it) => it.title).join("|");
    expect(titleSet("general")).not.toBe(titleSet("mle"));
    expect(titleSet("research")).not.toBe(titleSet("scientist"));
    expect(titleSet("mle")).not.toBe(titleSet("research"));
  });

  it("every relevant-experience and highlight link resolves to a published case study", async () => {
    const { publishedCaseStudies } = await import("@/content");
    const validSlugs = new Set(publishedCaseStudies.map((c) => c.slug));
    // Top highlight metrics still use hrefs.
    for (const m of topHighlights) {
      if (m.href) {
        expect(m.href).toMatch(/^\/experience(\/[a-z0-9-]+)?$/);
        const slug = m.href.replace(/^\/experience\/?/, "");
        if (slug) expect(validSlugs.has(slug)).toBe(true);
      }
    }
    // Relevant-experience items reference a published case study slug.
    for (const r of ALL_ROLES) {
      for (const it of relevantExperienceByRole[r]) {
        expect(validSlugs.has(it.caseStudy)).toBe(true);
      }
    }
  });

  it("featured projects are at most three and change by role", () => {
    for (const r of ALL_ROLES) {
      expect(featuredProjectsForRole(r, 3).length).toBeLessThanOrEqual(3);
    }
    const slugs = (r: RoleId) =>
      featuredProjectsForRole(r, 3).map((p) => p.slug).join(",");
    const orders = ALL_ROLES.map(slugs);
    expect(new Set(orders).size).toBeGreaterThan(1);
  });
});
