import type { Metadata } from "next";
import {
  profile,
  social,
  experience,
  education,
  skillGroups,
  RESUME_URL
} from "@/content";
import { ButtonLink } from "@/components/ui/button";
import { PrintButton } from "@/components/resume/print-button";

export const metadata: Metadata = {
  title: "Resume",
  description: `Printer-friendly resume for ${profile.name}.`
};

/**
 * Printer-friendly resume built from the same content as the rest of the site,
 * so it never drifts. The PDF download points to the verified general resume.
 */
export default function ResumePage() {
  return (
    <div className="container-page print-container py-10 md:py-14">
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-6">
        <p className="text-sm text-muted">
          A printer-friendly version. Use Print for PDF, or download the official one-pager.
        </p>
        <div className="flex gap-2">
          <PrintButton />
          <ButtonLink href={RESUME_URL} size="sm" external>
            Download PDF
          </ButtonLink>
        </div>
      </div>

      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{profile.name}</h1>
        <p className="mt-1 text-muted">{profile.headline}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-subtle">
          <span>{profile.location}</span>
          <span>{profile.email}</span>
          {social
            .filter((s) => s.label !== "Email")
            .map((s) => (
              <span key={s.label}>{s.handle}</span>
            ))}
        </p>
      </header>

      <section className="mb-6">
        <p className="max-w-prose text-sm leading-relaxed text-muted">{profile.intro}</p>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 border-b border-border pb-1 text-sm font-semibold uppercase tracking-wider text-ink">
          Experience
        </h2>
        <div className="space-y-4">
          {experience.map((c) =>
            c.roles.map((r) => (
              <div key={`${c.company}-${r.title}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-ink">
                    {r.title} · {c.company}
                  </p>
                  <p className="font-mono text-xs text-subtle">
                    {r.start} — {r.end ?? "Present"}
                  </p>
                </div>
                <ul className="mt-1 space-y-0.5">
                  {r.highlights.map((h) => (
                    <li
                      key={h}
                      className="relative pl-4 text-sm leading-snug text-muted before:absolute before:left-0 before:top-2 before:h-1 before:w-1 before:rounded-full before:bg-subtle"
                    >
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 border-b border-border pb-1 text-sm font-semibold uppercase tracking-wider text-ink">
          Education
        </h2>
        <div className="space-y-2">
          {education.map((e) => (
            <div key={e.school} className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-ink">
                <span className="font-medium">{e.degree}</span> · {e.school}
                {e.detail ? ` · ${e.detail}` : ""}
              </p>
              <p className="font-mono text-xs text-subtle">{e.period}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 border-b border-border pb-1 text-sm font-semibold uppercase tracking-wider text-ink">
          Skills
        </h2>
        <div className="space-y-1.5 text-sm">
          {skillGroups.map((g) => (
            <p key={g.id}>
              <span className="font-medium text-ink">{g.label}:</span>{" "}
              <span className="text-muted">{g.skills.join(", ")}</span>
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
