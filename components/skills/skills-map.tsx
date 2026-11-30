"use client";

import { useState } from "react";
import Link from "next/link";
import { skillGroups, evidenceForSkill } from "@/content";
import { projects as allProjects, publishedCaseStudies } from "@/content";
import { cn } from "@/lib/cn";

/**
 * Evidence-based skills view. Pick a skill to see the concrete work that backs
 * it. No proficiency bars or ratings. This is itself the accessible list-based
 * representation (a graph visualization would be an enhancement, not a
 * requirement) — it works with keyboard and screen readers via buttons + a
 * live region.
 */
export function SkillsMap() {
  const [selected, setSelected] = useState<string | null>(null);
  const evidence = selected ? evidenceForSkill(selected) : undefined;

  const projectSlug = (title: string) =>
    allProjects.find((p) => p.title === title || p.slug === title)?.slug;
  const caseSlug = (slug: string) =>
    publishedCaseStudies.find((c) => c.slug === slug)?.slug;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-6">
        {skillGroups.map((group) => (
          <div key={group.id}>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-subtle">
              {group.label}
              {group.developing && (
                <span className="rounded-[var(--radius-sm)] border border-border px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-muted">
                  developing
                </span>
              )}
            </h3>
            <div className="flex flex-wrap gap-2">
              {group.skills.map((skill) => {
                const hasEvidence = !!evidenceForSkill(skill);
                const active = selected === skill;
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setSelected(active ? null : skill)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-[var(--radius-md)] border px-3 py-1.5 text-sm transition-colors",
                      active
                        ? "border-accent bg-accent/10 text-accent"
                        : hasEvidence
                          ? "border-border text-ink hover:border-accent"
                          : "border-border text-muted"
                    )}
                  >
                    {skill}
                    {hasEvidence && (
                      <span aria-hidden className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <aside
        aria-live="polite"
        className="h-fit rounded-[var(--radius-lg)] border border-border bg-surface p-5 lg:sticky lg:top-24"
      >
        {!selected && (
          <p className="text-sm text-muted">
            Select a skill to see the work that backs it. A dot marks skills with
            linked evidence.
          </p>
        )}
        {selected && !evidence && (
          <p className="text-sm text-muted">
            <span className="font-medium text-ink">{selected}</span> — used across
            projects and coursework; no dedicated write-up linked yet.
          </p>
        )}
        {selected && evidence && (
          <div>
            <p className="text-base font-semibold text-ink">{selected}</p>
            {evidence.experience?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  Experience
                </p>
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {evidence.experience.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {evidence.caseStudies?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  Case studies
                </p>
                <ul className="mt-1 space-y-1 text-sm">
                  {evidence.caseStudies.map((s) => {
                    const valid = caseSlug(s);
                    return (
                      <li key={s}>
                        {valid ? (
                          <Link href={`/experience/${valid}`} className="text-accent hover:underline">
                            {s.replace(/-/g, " ")}
                          </Link>
                        ) : (
                          <span className="text-muted">{s.replace(/-/g, " ")} (draft)</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {evidence.projects?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  Projects
                </p>
                <ul className="mt-1 space-y-1 text-sm">
                  {evidence.projects.map((p) => {
                    const slug = projectSlug(p);
                    return (
                      <li key={p}>
                        {slug ? (
                          <Link href={`/projects/${slug}`} className="text-accent hover:underline">
                            {p.replace(/-/g, " ")}
                          </Link>
                        ) : (
                          <span className="text-muted">{p}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {evidence.coursework?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  Coursework
                </p>
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {evidence.coursework.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </aside>
    </div>
  );
}
