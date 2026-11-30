import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { InDevelopment } from "@/components/layout/in-development";
import { publishedResearch } from "@/content/research/registry";
import { Card, Tag } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Research",
  description:
    "Paper reading notes, reproductions, and research engineering by Amrit Satpathy."
};

export default function ResearchPage() {
  const notes = publishedResearch
    .slice()
    .sort((a, b) => b.meta.date.localeCompare(a.meta.date));

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Research notes & reproductions"
        description="Paper notes and experiments, growing through the master's. No fabricated papers or results — reading notes are labelled as such."
      />
      <div className="container-page py-12 md:py-16">
        {notes.length === 0 ? (
          <InDevelopment what="Research notes will appear here as the work accumulates." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {notes.map(({ meta }) => (
              <Link key={meta.slug} href={`/research/${meta.slug}`} className="block h-full">
                <Card as="article" className="h-full p-5 hover:border-border-strong">
                  <div className="flex items-center gap-3 text-xs text-subtle">
                    <time dateTime={meta.date}>{meta.date}</time>
                    {meta.readingMinutes && <span>· {meta.readingMinutes} min read</span>}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-ink">{meta.title}</h2>
                  {meta.paperAuthors && (
                    <p className="mt-1 text-xs text-subtle">{meta.paperAuthors}</p>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-muted">{meta.description}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {meta.tags.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
