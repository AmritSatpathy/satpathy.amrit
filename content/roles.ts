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
    label: "AI Engineer",
    shortLabel: "AI Engineer",
    summary:
      "Former Amazon SDE II with four years of software engineering experience across generative AI applications, NLP-powered systems, and scalable cloud infrastructure — now an NUS M.Sc. candidate specializing in LLM applications, agentic workflows, and inference optimization.",
    resumeUrl: RESUME_URL
  },
  mle: {
    id: "mle",
    label: "ML Engineer",
    shortLabel: "ML Engineer",
    summary:
      "Former Amazon SDE II with four years of experience in production ML feature pipelines, fraud-detection infrastructure, and scalable distributed systems, with master's projects in recommendation systems and LLM inference optimization.",
    resumeUrl:
      "https://amritsat-resume.s3.ap-southeast-2.amazonaws.com/AmritSatpathyMLE.pdf"
  },
  research: {
    id: "research",
    label: "Research Engineer",
    shortLabel: "Research Engineer",
    summary:
      "Former Amazon SDE II with four years in distributed systems, performance optimization, and scalable infrastructure, now working on compute-efficient Transformer training, LLM inference optimization, and controlled performance benchmarking.",
    resumeUrl:
      "https://amritsat-resume.s3.ap-southeast-2.amazonaws.com/AmritSatpathyRE.pdf"
  },
  scientist: {
    id: "scientist",
    label: "Applied Scientist",
    shortLabel: "Applied Scientist",
    summary:
      "NUS M.Sc. candidate and former Amazon SDE II with four years supporting fraud-risk assessment, ML model monitoring, and controlled experimentation. Research interests: causal inference, statistical learning, uncertainty quantification, and recommendation systems.",
    resumeUrl:
      "https://amritsat-resume.s3.ap-southeast-2.amazonaws.com/AmritSatpathyAppliedScientist.pdf"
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
