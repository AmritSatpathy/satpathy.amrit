import { experience } from "@/content";
import { Tag } from "@/components/ui/primitives";

/**
 * Career timeline. Renders companies and their roles with highlights and
 * technologies. End dates are shown as stored; a null/absent end reads as
 * "Present" (not currently used, since Amazon has a provisional end date).
 */
export function Timeline() {
  return (
    <ol className="relative border-l border-border pl-6">
      {experience.map((company) => (
        <li key={company.company} className="mb-12 last:mb-0">
          <span
            aria-hidden
            className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border border-accent bg-bg"
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold text-ink">{company.company}</h2>
            <span className="text-sm text-subtle">{company.location}</span>
          </div>

          <div className="mt-5 space-y-6">
            {company.roles.map((role) => (
              <div
                key={`${company.company}-${role.title}`}
                className="border-l border-border pl-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-medium text-ink">{role.title}</h3>
                  <span className="font-mono text-xs text-subtle">
                    {role.start} — {role.end ?? "Present"}
                  </span>
                </div>
                {role.summary && (
                  <p className="mt-1 text-sm text-muted">{role.summary}</p>
                )}
                <ul className="mt-3 space-y-1.5">
                  {role.highlights.map((h) => (
                    <li
                      key={h}
                      className="relative pl-4 text-sm leading-relaxed text-muted before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-subtle"
                    >
                      {h}
                    </li>
                  ))}
                </ul>
                {role.technologies.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {role.technologies.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
