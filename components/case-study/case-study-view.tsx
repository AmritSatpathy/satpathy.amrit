import type { CaseStudy } from "@/content/types";
import { Tag } from "@/components/ui/primitives";
import { ArchitectureDiagramView } from "./architecture-diagram";

/** A subsection that renders only when it has content. */
function Block({
  title,
  children,
  show
}: {
  title: string;
  children: React.ReactNode;
  show: boolean;
}) {
  if (!show) return null;
  return (
    <section className="border-t border-border py-8">
      <h2 className="mb-4 text-lg font-semibold text-ink">{title}</h2>
      <div className="max-w-prose text-muted [&_p]:leading-relaxed">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li
          key={it}
          className="relative pl-4 leading-relaxed before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-subtle"
        >
          {it}
        </li>
      ))}
    </ul>
  );
}

/**
 * Renders a case study, showing only the sections that are populated. This lets
 * partial case studies exist without empty headings.
 */
export function CaseStudyView({ study }: { study: CaseStudy }) {
  return (
    <article>
      <div className="border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-subtle">
          {study.company && <span>{study.company}</span>}
          {study.role && <span>· {study.role}</span>}
          {study.period && <span className="font-mono">· {study.period}</span>}
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">
          {study.title}
        </h1>
        {study.summary && (
          <p className="mt-4 max-w-2xl text-lg text-muted">{study.summary}</p>
        )}
        {study.technologies.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {study.technologies.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
        )}
      </div>

      <Block title="Problem" show={!!study.problem}>
        <p>{study.problem}</p>
      </Block>

      <Block title="Context" show={!!study.context}>
        <p>{study.context}</p>
      </Block>

      <Block title="Constraints" show={!!study.constraints?.length}>
        <Bullets items={study.constraints ?? []} />
      </Block>

      <Block title="My contribution" show={!!study.contribution?.length}>
        <Bullets items={study.contribution ?? []} />
      </Block>

      {study.architecture && (
        <section className="border-t border-border py-8">
          <h2 className="mb-2 text-lg font-semibold text-ink">
            System architecture
          </h2>
          <ArchitectureDiagramView diagram={study.architecture} />
        </section>
      )}

      <Block title="Alternatives considered" show={!!study.alternatives?.length}>
        <ul className="space-y-3">
          {(study.alternatives ?? []).map((a) => (
            <li key={a.option}>
              <p className="font-medium text-ink">{a.option}</p>
              <p className="text-sm">{a.why}</p>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Design decisions" show={!!study.decisions?.length}>
        <ul className="space-y-3">
          {(study.decisions ?? []).map((d) => (
            <li key={d.decision}>
              <p className="font-medium text-ink">{d.decision}</p>
              <p className="text-sm">{d.rationale}</p>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Implementation" show={!!study.implementation}>
        <p>{study.implementation}</p>
      </Block>

      <Block title="Technical challenges" show={!!study.challenges?.length}>
        <Bullets items={study.challenges ?? []} />
      </Block>

      <Block title="Engineering trade-offs" show={!!study.tradeoffs?.length}>
        <ul className="space-y-3">
          {(study.tradeoffs ?? []).map((t, i) => (
            <li key={i}>
              <p className="text-ink">
                Chose <span className="font-medium">{t.chose}</span> over{" "}
                <span className="font-medium">{t.over}</span>
              </p>
              <p className="text-sm">{t.because}</p>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Impact" show={!!study.impact?.length}>
        <ul className="space-y-2">
          {(study.impact ?? []).map((im) => (
            <li key={im.metric}>
              <span className="font-medium text-ink">{im.metric}</span>
              {im.detail && <span className="text-sm"> — {im.detail}</span>}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Lessons learned" show={!!study.lessons?.length}>
        <Bullets items={study.lessons ?? []} />
      </Block>
    </article>
  );
}
