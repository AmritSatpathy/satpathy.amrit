import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { publishedCaseStudies } from "@/content";
import { Card, Tag } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Experience",
  description:
    "Engineering case studies from Amrit Satpathy's four years at Amazon — problem, architecture, trade-offs, and impact."
};

export default function ExperiencePage() {
  return (
    <>
      <PageHeader
        eyebrow="Experience · Amazon, 2022 – 2026"
        title="Engineering case studies"
        description="Deep dives into the most significant work from four years at Amazon — each with the problem, a generalized architecture, the trade-offs, and quantified impact."
      />
      <div className="container-page py-12 md:py-16">
        <div className="grid gap-4 md:grid-cols-2">
          {publishedCaseStudies.map((c) => (
            <Link key={c.slug} href={`/experience/${c.slug}`} className="block h-full">
              <Card as="article" className="h-full p-5 hover:border-border-strong">
                <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
                  {c.company && <span>{c.company}</span>}
                  {c.role && <span>· {c.role}</span>}
                  {c.period && <span className="font-mono">· {c.period}</span>}
                </div>
                <h2 className="mt-2 text-lg font-semibold text-ink">{c.title}</h2>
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
      </div>
    </>
  );
}
