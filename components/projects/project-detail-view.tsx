import type { Project, ProjectDetail } from "@/content/types";
import { StatusPill, Tag } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

function Block({
  title,
  show,
  children
}: {
  title: string;
  show: boolean;
  children: React.ReactNode;
}) {
  if (!show) return null;
  return (
    <section className="border-t border-border py-8">
      <h2 className="mb-4 text-lg font-semibold text-ink">{title}</h2>
      <div className="max-w-prose text-muted [&_p]:leading-relaxed">{children}</div>
    </section>
  );
}

/** Renders a project with its optional deep-dive sections (only if present). */
export function ProjectDetailView({
  project,
  detail
}: {
  project: Project;
  detail?: ProjectDetail;
}) {
  return (
    <article>
      <div className="border-b border-border pb-8">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium uppercase tracking-wider text-subtle">
            {project.category.replace("-", " ")}
          </span>
          <StatusPill status={project.status} />
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">
          {project.title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{project.summary}</p>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {project.technologies.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
        {(project.links?.demo || project.links?.github) && (
          <div className="mt-6 flex flex-wrap gap-3">
            {project.links?.demo && (
              <ButtonLink href={project.links.demo} size="sm">
                Open demo
              </ButtonLink>
            )}
            {project.links?.github && (
              <ButtonLink href={project.links.github} variant="secondary" size="sm" external>
                GitHub
              </ButtonLink>
            )}
          </div>
        )}
      </div>

      {project.description && (
        <section className="border-t border-border py-8">
          <p className="max-w-prose leading-relaxed text-muted">{project.description}</p>
        </section>
      )}

      <Block title="Overview" show={!!detail?.overview}>
        <p>{detail?.overview}</p>
      </Block>
      <Block title="Motivation" show={!!detail?.motivation}>
        <p>{detail?.motivation}</p>
      </Block>
      <Block title="Problem" show={!!detail?.problem}>
        <p>{detail?.problem}</p>
      </Block>
      <Block title="Methodology" show={!!detail?.methodology}>
        <p>{detail?.methodology}</p>
      </Block>
      <Block title="Implementation" show={!!detail?.implementation}>
        <p>{detail?.implementation}</p>
      </Block>

      <Block title="Results" show={!!detail?.results?.length}>
        <ul className="space-y-2">
          {(detail?.results ?? []).map((r) => (
            <li key={r.metric}>
              <span className="font-medium text-ink">{r.metric}: {r.value}</span>
              {r.note && <span className="text-sm"> ({r.note})</span>}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Limitations" show={!!detail?.limitations?.length}>
        <ul className="space-y-2">
          {(detail?.limitations ?? []).map((l) => (
            <li
              key={l}
              className="relative pl-4 leading-relaxed before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-subtle"
            >
              {l}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Future work" show={!!detail?.futureWork?.length}>
        <ul className="space-y-2">
          {(detail?.futureWork ?? []).map((f) => (
            <li
              key={f}
              className="relative pl-4 leading-relaxed before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-subtle"
            >
              {f}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Reproducibility" show={!!detail?.reproducibility}>
        <p>{detail?.reproducibility}</p>
      </Block>
    </article>
  );
}
