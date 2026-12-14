/**
 * Shared content types for the portfolio.
 *
 * Content is kept separate from presentation: every page reads from typed
 * modules in `content/` so that adding a project, role, or experience entry
 * never requires touching a component. Optional fields are modelled explicitly
 * so missing data degrades gracefully rather than throwing.
 */

export type RoleId = "general" | "mle" | "research" | "scientist";

export type DevStatus =
  | "concept"
  | "in-progress"
  | "experimental"
  | "completed"
  | "archived";

export type ProjectCategory =
  | "machine-learning"
  | "ml-systems"
  | "distributed-systems"
  | "research"
  | "applied-ai"
  | "academic"
  | "software-engineering"
  | "archived";

export type ProjectKind =
  | "professional"
  | "personal"
  | "academic"
  | "research"
  | "experiment";

export interface SocialLink {
  label: string;
  href: string;
  /** Short handle shown in compact UI. */
  handle?: string;
}

export interface Profile {
  name: string;
  /** Short role line, e.g. "Software Engineer -> ML & AI Systems". */
  headline: string;
  tagline: string;
  /** 1-2 sentence intro used on the hero. */
  intro: string;
  location: string;
  email: string;
  phone?: string;
  availability?: string;
  social: SocialLink[];
  /** Absolute or site-relative URL for the general resume. */
  resumeUrl: string;
}

export interface NavItem {
  label: string;
  href: string;
  /** Items shown in the navbar vs. only in the command palette / footer. */
  primary: boolean;
}

/**
 * One accomplishment within a role: a short title, an expanded (prose)
 * description, and the case study that tells the full story.
 */
export interface ExperienceItem {
  title: string;
  description: string;
  /** Slug of the case study this item links to (must be published). */
  caseStudy: string;
  technologies?: string[];
}

export interface ExperienceRole {
  title: string;
  start: string;
  /** Omit or null for current roles. */
  end?: string | null;
  summary?: string;
  /** Accomplishments, each linking to a full case study. */
  items: ExperienceItem[];
  technologies: string[];
}

export interface Experience {
  company: string;
  location: string;
  /** Overall span, e.g. "2022 - 2025". Derived display is in the component. */
  roles: ExperienceRole[];
  /** Relevance weight per role for ordering (0-100). */
  relevance?: Partial<Record<RoleId, number>>;
}

export interface ImpactMetric {
  id: string;
  value: string;
  label: string;
  /** Optional link to a case study or experience anchor. */
  href?: string;
}

export interface Project {
  title: string;
  slug: string;
  summary: string;
  description?: string;
  category: ProjectCategory;
  kind: ProjectKind;
  technologies: string[];
  start: string;
  updated?: string;
  status: DevStatus;
  featured?: boolean;
  /** Relevance weight per role for ordering (0-100). */
  relevance?: Partial<Record<RoleId, number>>;
  links?: {
    github?: string;
    /** Internal interactive showcase route, e.g. /projects/kv-router. */
    showcase?: string;
    demo?: string;
    article?: string;
    paper?: string;
  };
}

export interface RoleConfig {
  id: RoleId;
  label: string;
  /** Short label for chips/URLs. */
  shortLabel: string;
  /** Role-specific professional summary shown on the hero. */
  summary: string;
  /** Resume URL for this role; falls back to the general resume if absent. */
  resumeUrl?: string;
}

export interface SkillGroup {
  id: string;
  label: string;
  skills: string[];
  /** True for skills actively used in production vs. being developed. */
  developing?: boolean;
}

export interface EducationEntry {
  school: string;
  location: string;
  degree: string;
  period: string;
  detail?: string;
  coursework?: string[];
  current?: boolean;
}

export interface NowEntry {
  heading: string;
  items: string[];
}

export interface NowPage {
  updated: string;
  entries: NowEntry[];
}

/* ---------------------------------------------------------------------------
 * Case studies (Phase 2)
 * A case study renders only the sections that contain content, so partial
 * drafts never show empty headings. `draft: true` excludes it from production.
 * ------------------------------------------------------------------------- */

export interface ArchitectureNode {
  id: string;
  label: string;
  /** What this component is responsible for. */
  responsibility?: string;
  /** Grouping column for layout (e.g. "ingest", "process", "store"). */
  group?: string;
}

export interface ArchitectureEdge {
  from: string;
  to: string;
  label?: string;
}

export interface ArchitectureDiagram {
  title?: string;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
}

export interface CaseStudy {
  slug: string;
  title: string;
  company?: string;
  role?: string;
  period?: string;
  draft?: boolean;
  relevance?: Partial<Record<RoleId, number>>;
  technologies: string[];
  /** Related content by slug. */
  relatedProjects?: string[];
  relatedSkills?: string[];
  /** All optional; only populated sections render. */
  summary?: string;
  problem?: string;
  context?: string;
  constraints?: string[];
  contribution?: string[];
  architecture?: ArchitectureDiagram;
  alternatives?: { option: string; why: string }[];
  decisions?: { decision: string; rationale: string }[];
  implementation?: string;
  challenges?: string[];
  tradeoffs?: { chose: string; over: string; because: string }[];
  impact?: { metric: string; detail?: string }[];
  lessons?: string[];
}

/* ---------------------------------------------------------------------------
 * Project detail content (Phase 2)
 * Mirrors the case-study "render only what exists" philosophy for projects.
 * ------------------------------------------------------------------------- */

export interface ProjectDetail {
  slug: string;
  overview?: string;
  motivation?: string;
  problem?: string;
  methodology?: string;
  implementation?: string;
  results?: { metric: string; value: string; note?: string }[];
  limitations?: string[];
  futureWork?: string[];
  reproducibility?: string;
}

/* ---------------------------------------------------------------------------
 * Skill evidence (Phase 2)
 * Links a skill to the concrete work that backs it.
 * ------------------------------------------------------------------------- */

export interface SkillEvidence {
  /** Skill name, matching an entry in a SkillGroup. */
  skill: string;
  experience?: string[];
  projects?: string[];
  caseStudies?: string[];
  coursework?: string[];
}

/* ---------------------------------------------------------------------------
 * Articles & research notes (Phase 3)
 * Metadata lives in a typed registry; the body is an MDX component. `draft`
 * excludes an entry from production listings and routes.
 * ------------------------------------------------------------------------- */

export type ArticleCategory =
  | "distributed-systems"
  | "machine-learning"
  | "ml-infrastructure"
  | "ai-research"
  | "paper-notes"
  | "math"
  | "engineering-lessons"
  | "dev-log";

export interface ContentMeta {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated?: string;
  tags: string[];
  draft?: boolean;
  /** Minutes; computed at build from the raw body length. */
  readingMinutes?: number;
}

export interface ArticleMeta extends ContentMeta {
  category: ArticleCategory;
}

export interface ResearchNoteMeta extends ContentMeta {
  paperTitle?: string;
  paperAuthors?: string;
  paperUrl?: string;
  /** Related project/implementation slugs. */
  relatedProjects?: string[];
}
