import Link from "next/link";
import type { Project } from "@/content/types";
import { Card, StatusPill, Tag } from "@/components/ui/primitives";

const kindLabel: Record<Project["kind"], string> = {
  professional: "Professional",
  personal: "Personal",
  academic: "Academic",
  research: "Research",
  experiment: "Experiment"
};

/**
 * A project card with real, independently-clickable actions.
 *
 * A full-card overlay link navigates to the card's primary target (the
 * showcase if present, else the detail page). The "Interactive Showcase" and
 * "Source Code" buttons sit above that overlay (higher z-index with pointer
 * events) so they are genuine links in their own right — avoiding nested <a>
 * by being siblings of the overlay, not descendants.
 */
export function ProjectCard({ project }: { project: Project }) {
  const showcase = project.links?.showcase;
  const github = project.links?.github;
  const primaryHref = showcase ?? `/projects/${project.slug}`;
  const primaryLabel = showcase ? "Interactive Showcase" : "View details";

  return (
    <Card
      as="article"
      className="group relative flex h-full flex-col p-5 transition-colors hover:border-border-strong"
    >
      {/* Full-card overlay link (same tab). Sits behind the action buttons. */}
      <Link
        href={primaryHref}
        className="absolute inset-0 z-0 rounded-[var(--radius-lg)]"
        aria-label={`${primaryLabel}: ${project.title}`}
      />

      <div className="pointer-events-none relative z-[1] flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-subtle">
          {kindLabel[project.kind]}
        </span>
        <StatusPill status={project.status} />
      </div>

      <h3 className="pointer-events-none relative z-[1] mt-3 text-lg font-semibold text-ink">
        {project.title}
      </h3>
      <p className="pointer-events-none relative z-[1] mt-2 flex-1 text-sm leading-relaxed text-muted">
        {project.summary}
      </p>

      <div className="pointer-events-none relative z-[1] mt-4 flex flex-wrap gap-1.5">
        {project.technologies.slice(0, 5).map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
      </div>

      <div className="relative z-[2] mt-5 flex flex-wrap items-center gap-3 text-sm">
        {showcase ? (
          <Link
            href={showcase}
            className="inline-flex items-center gap-1 rounded-[var(--radius-md)] bg-accent px-3 py-1.5 font-medium text-accent-ink transition-opacity hover:opacity-90"
          >
            Interactive Showcase →
          </Link>
        ) : (
          <Link
            href={`/projects/${project.slug}`}
            className="font-medium text-accent hover:underline"
          >
            View details →
          </Link>
        )}
        {github && (
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            Source Code
          </a>
        )}
      </div>
    </Card>
  );
}
