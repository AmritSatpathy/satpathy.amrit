"use client";

import Link from "next/link";
import {
  topHighlights,
  relevantExperienceForRole,
  caseStudyBySlug,
  experience
} from "@/content";
import { useRole } from "@/components/role/role-provider";
import { Eyebrow, Tag } from "@/components/ui/primitives";

/**
 * Map a case-study short role ("SDE II"/"SDE I"/"SDE Intern") to the matching
 * entry in the experience timeline, so we can show the role's full title,
 * company, and span in the group header.
 */
const ROLE_TITLE_BY_SHORT: Record<string, string> = {
  "SDE II": "Software Development Engineer II",
  "SDE I": "Software Development Engineer I",
  "SDE Intern": "System Development Engineer Intern"
};

function roleSpan(shortRole?: string): { company: string; period: string } | null {
  if (!shortRole) return null;
  const fullTitle = ROLE_TITLE_BY_SHORT[shortRole] ?? shortRole;
  for (const company of experience) {
    const match = company.roles.find((r) => r.title === fullTitle);
    if (match) {
      return {
        company: company.company,
        period: `${match.start} — ${match.end ?? "Present"}`
      };
    }
  }
  return null;
}

/**
 * Professional impact.
 *
 * Top: four headline metrics shown for every role (the strongest wins).
 * Below: a role-specific "relevant experience" list, tailored to the selected
 * profile, each linking to its case study. A footer link leads to the full
 * experience + case studies.
 */
export function Impact() {
  const { role } = useRole();
  const highlights = topHighlights.slice(0, 4);
  const relevant = relevantExperienceForRole(role);

  // Group the role's relevant items under one header per job role (not per
  // case-study period): a single "Company · Role" with the role's full span.
  const groups: {
    key: string;
    company?: string;
    role?: string;
    period?: string;
    items: typeof relevant;
  }[] = [];
  for (const item of relevant) {
    const shortRole = item.roleTitle;
    const key = shortRole;
    let group = groups.find((g) => g.key === key);
    if (!group) {
      const span = roleSpan(shortRole);
      group = {
        key,
        company: span?.company ?? "Amazon",
        role: shortRole,
        period: span?.period,
        items: []
      };
      groups.push(group);
    }
    group.items.push(item);
  }

  return (
    <section className="border-b border-border bg-surface-2/40">
      <div className="container-page py-14">
        <Eyebrow className="mb-8">Professional impact</Eyebrow>

        {/* Headline metrics — same four for every role. */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-border bg-border md:grid-cols-4">
          {highlights.map((m) => {
            const body = (
              <div className="flex h-full flex-col gap-1 bg-surface p-5 transition-colors group-hover:bg-surface-2">
                <dt className="text-2xl font-semibold tracking-tight text-ink md:text-3xl">
                  {m.value}
                </dt>
                <dd className="text-sm text-muted">{m.label}</dd>
              </div>
            );
            return m.href ? (
              <Link key={m.id} href={m.href} className="group block">
                {body}
              </Link>
            ) : (
              <div key={m.id} className="group">
                {body}
              </div>
            );
          })}
        </dl>

        {/* Role-specific relevant experience — stacked cards. The role title
            and year sit above each card; technology tags come from the linked
            case study. */}
        <div className="mt-10">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-subtle">
            Relevant experience
          </h3>
          <div className="space-y-8">
            {groups.map((group) => (
              <div key={group.key}>
                {/* One header per role: Company · Role · Year. */}
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                  <h4 className="text-base font-semibold text-ink">
                    {[group.company, group.role].filter(Boolean).join(" · ")}
                  </h4>
                  {group.period && (
                    <span className="font-mono text-xs text-subtle">
                      {group.period}
                    </span>
                  )}
                </div>

                {/* Case-study cards grouped under this role. */}
                <div className="space-y-3">
                  {group.items.map((item) => {
                    const study = caseStudyBySlug(item.caseStudy);
                    const tags: string[] = study?.technologies ?? [];
                    return (
                      <article
                        key={item.caseStudy + item.title}
                        className="rounded-[var(--radius-lg)] border border-border bg-surface p-5"
                      >
                        <h5 className="font-medium text-ink">{item.title}</h5>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">
                          {item.description}
                        </p>
                        {tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {tags.slice(0, 6).map((t) => (
                              <Tag key={t}>{t}</Tag>
                            ))}
                          </div>
                        )}
                        <Link
                          href={`/experience/${item.caseStudy}`}
                          className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
                        >
                          Read case study →
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <Link
            href="/experience"
            className="text-sm font-medium text-accent hover:underline"
          >
            See full experience &amp; case studies →
          </Link>
        </div>
      </div>
    </section>
  );
}
