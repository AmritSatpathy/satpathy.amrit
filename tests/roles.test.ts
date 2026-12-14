import { describe, it, expect } from "vitest";
import { normalizeRole, resumeForRole, roles, DEFAULT_ROLE } from "@/content/roles";
import { RESUME_URL } from "@/content/profile";
import { projectsForRole, featuredProjectsForRole } from "@/content";

describe("role logic", () => {
  it("normalizeRole accepts valid roles and defaults otherwise", () => {
    expect(normalizeRole("mle")).toBe("mle");
    expect(normalizeRole("research")).toBe("research");
    expect(normalizeRole("scientist")).toBe("scientist");
    expect(normalizeRole("general")).toBe("general");
    expect(normalizeRole("bogus")).toBe(DEFAULT_ROLE);
    expect(normalizeRole(undefined)).toBe(DEFAULT_ROLE);
    expect(normalizeRole(42)).toBe(DEFAULT_ROLE);
  });

  it("resumeForRole returns each role's resume, or the general one as fallback", () => {
    // general always resolves to the canonical resume
    expect(resumeForRole("general")).toBe(RESUME_URL);

    for (const id of Object.keys(roles) as (keyof typeof roles)[]) {
      const url = resumeForRole(id);
      // every role resolves to a non-empty S3 resume URL
      expect(url).toMatch(/^https:\/\/amritsat-resume\..*\.pdf$/);
      // a role with its own variant uses it; otherwise it falls back to general
      expect(url).toBe(roles[id].resumeUrl ?? RESUME_URL);
    }
  });

  it("projectsForRole orders by that role's relevance (desc)", () => {
    const ordered = projectsForRole("mle");
    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1].relevance?.mle ?? 0;
      const cur = ordered[i].relevance?.mle ?? 0;
      expect(prev).toBeGreaterThanOrEqual(cur);
    }
  });

  it("featuredProjectsForRole returns only featured projects", () => {
    const featured = featuredProjectsForRole("general", 10);
    expect(featured.every((p) => p.featured)).toBe(true);
  });
});
