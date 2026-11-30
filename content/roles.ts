import type { RoleConfig, RoleId } from "./types";
import { RESUME_URL } from "./profile";

/**
 * Role-based personalization. Selecting a role changes emphasis, ordering, and
 * the hero summary — never the underlying facts. Resume URLs fall back to the
 * general resume when a role-specific variant does not exist.
 */

export const DEFAULT_ROLE: RoleId = "general";

export const roles: Record<RoleId, RoleConfig> = {
  general: {
    id: "general",
    label: "General overview",
    shortLabel: "Overview",
    summary:
      "An experienced software engineer building expertise at the intersection of scalable systems, machine learning, and AI research.",
    focusAreaIds: [
      "ml-systems",
      "distributed-systems",
      "efficient-inference",
      "research-engineering",
      "applied-ml"
    ],
    resumeUrl: RESUME_URL
  },
  mle: {
    id: "mle",
    label: "Machine Learning Engineering",
    shortLabel: "ML Engineering",
    summary:
      "A production engineer applying ~4.5 years of distributed-systems experience to building and serving machine learning systems efficiently at scale.",
    focusAreaIds: ["ml-systems", "efficient-inference", "distributed-systems"]
    // resumeUrl omitted -> falls back to the general resume
  },
  research: {
    id: "research",
    label: "Research Engineering",
    shortLabel: "Research Eng",
    summary:
      "An engineer who turns research into working systems — reproducing papers, running experiments, and building the infrastructure that research depends on.",
    focusAreaIds: ["research-engineering", "efficient-inference", "ml-systems"]
  },
  scientist: {
    id: "scientist",
    label: "Applied Science",
    shortLabel: "Applied Science",
    summary:
      "An applied engineer pairing production experience with a machine-learning master's to take applied-ML problems from data to deployed system.",
    focusAreaIds: ["applied-ml", "ml-systems", "research-engineering"]
  }
};

/** Resolve a raw query/stored value to a valid role, defaulting safely. */
export function normalizeRole(value: unknown): RoleId {
  if (
    value === "general" ||
    value === "mle" ||
    value === "research" ||
    value === "scientist"
  ) {
    return value;
  }
  return DEFAULT_ROLE;
}

/** The resume URL for a role, falling back to the general resume. */
export function resumeForRole(role: RoleId): string {
  return roles[role].resumeUrl ?? RESUME_URL;
}
