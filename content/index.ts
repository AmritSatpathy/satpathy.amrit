/**
 * Content barrel + role-aware selectors.
 *
 * Components import from `@/content` and never reach into individual files.
 * Selectors centralize role-based ordering so a page component stays a thin
 * view over already-sorted data.
 */

export * from "./types";
export { profile, navigation, focusAreas, social, RESUME_URL } from "./profile";
export { experience, impactMetrics } from "./experience";
export { projects } from "./projects";
export { skillGroups } from "./skills";
export { education } from "./education";
export { now } from "./now";
export { roles, DEFAULT_ROLE, normalizeRole, resumeForRole } from "./roles";
export {
  caseStudies,
  publishedCaseStudies,
  caseStudyBySlug
} from "./case-studies";
export { projectDetails, projectDetailBySlug } from "./project-details";
export { skillEvidence, evidenceForSkill } from "./skill-evidence";

import type { Project, RoleId, FocusArea, CaseStudy } from "./types";
import { projects } from "./projects";
import { focusAreas } from "./profile";
import { roles } from "./roles";
import { publishedCaseStudies } from "./case-studies";

/** Projects sorted by relevance to a role (desc), featured first on ties. */
export function projectsForRole(role: RoleId): Project[] {
  return [...projects].sort((a, b) => {
    const ra = a.relevance?.[role] ?? 0;
    const rb = b.relevance?.[role] ?? 0;
    if (rb !== ra) return rb - ra;
    return Number(b.featured ?? false) - Number(a.featured ?? false);
  });
}

/** Featured projects for the homepage, ordered by role relevance. */
export function featuredProjectsForRole(role: RoleId, limit = 3): Project[] {
  return projectsForRole(role)
    .filter((p) => p.featured)
    .slice(0, limit);
}

/** Focus areas a role wants to surface, in the role's configured order. */
export function focusAreasForRole(role: RoleId): FocusArea[] {
  const order = roles[role].focusAreaIds;
  return order
    .map((id) => focusAreas.find((f) => f.id === id))
    .filter((f): f is FocusArea => Boolean(f));
}

/** Published case studies sorted by relevance to a role (desc). */
export function caseStudiesForRole(role: RoleId): CaseStudy[] {
  return [...publishedCaseStudies].sort(
    (a, b) => (b.relevance?.[role] ?? 0) - (a.relevance?.[role] ?? 0)
  );
}
