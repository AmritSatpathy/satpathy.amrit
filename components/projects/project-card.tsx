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
 * A clickable project card.
 *
 * To avoid nesting <a> inside <a> (invalid HTML), the card is a plain
 * container with a full-bleed overlay link for the primary "view details"
 * navigation. Secondary links (Demo, GitHub) sit above that overlay with a
 * higher z-index, so they are siblings of the card link, not descendants.
 */
export function ProjectCard({ project }: { project: Project }) {
  const demo = project.links?.demo;
  const github = project.links?.github;

  return (
    <Card
      as="article"
      className="group relative flex h-full flex-col p-5 transition-colors hover:border-border-strong"
    >
      {/* Primary navigation: a full-card overlay link. */}
      <Link
        href={`/projects/${project.slug}`}
        className="absolute inset-0 z-0 rounded-[var(--radius-lg)]"
        aria-label={`View project: ${project.title}`}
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

      <div className="relative z-[1] mt-4 flex flex-wrap items-center gap-4 text-sm">
        <span className="pointer-events-none font-medium text-accent group-hover:underline">
          View details →
        </span>
        {demo && (
          <a
            href={demo}
            className="relative z-[2] text-muted hover:text-ink"
          >
            Demo
          </a>
        )}
        {github && (
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-[2] text-muted hover:text-ink"
          >
            GitHub
          </a>
        )}
      </div>
    </Card>
  );
}
