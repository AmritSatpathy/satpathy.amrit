import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Timeline } from "@/components/experience/timeline";
import { publishedCaseStudies } from "@/content";
import { Card, Section, Tag } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Experience",
  description:
    "Career timeline, engineering case studies, and accomplishments of Amrit Satpathy, former Amazon SDE II."
};

export default function ExperiencePage() {
  return (
    <>
      <PageHeader
        eyebrow="Experience"
        title="Career timeline"
        description="Roles, responsibilities, and quantifiable impact, with deeper engineering case studies for the most significant work."
      />
      <div className="container-page py-12 md:py-16">
        <Timeline />

        {publishedCaseStudies.length > 0 && (
          <Section
            eyebrow="Case studies"
            title="Engineering deep dives"
            description="Generalized write-ups — problem, architecture, trade-offs, and impact."
            className="border-t border-border"
          >
            <div className="grid gap-4 md:grid-cols-2">
              {publishedCaseStudies.map((c) => (
                <Link key={c.slug} href={`/experience/${c.slug}`} className="block h-full">
                  <Card as="article" className="h-full p-5 hover:border-border-strong">
                    <div className="flex items-center gap-2 text-xs text-subtle">
                      {c.company && <span>{c.company}</span>}
                      {c.period && <span className="font-mono">· {c.period}</span>}
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-ink">{c.title}</h3>
                    {c.summary && (
                      <p className="mt-2 text-sm leading-relaxed text-muted">{c.summary}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {c.technologies.slice(0, 4).map((t) => (
                        <Tag key={t}>{t}</Tag>
                      ))}
                    </div>
                    <p className="mt-4 text-sm font-medium text-accent">Read case study →</p>
                  </Card>
                </Link>
              ))}
            </div>
          </Section>
        )}
      </div>
    </>
  );
}
