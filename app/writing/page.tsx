import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { InDevelopment } from "@/components/layout/in-development";
import { publishedArticles } from "@/content/articles/registry";
import { Card, Tag } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Writing",
  description: "Technical writing on distributed systems, ML, and AI by Amrit Satpathy."
};

export default function WritingPage() {
  const articles = publishedArticles
    .slice()
    .sort((a, b) => b.meta.date.localeCompare(a.meta.date));

  return (
    <>
      <PageHeader
        eyebrow="Writing"
        title="Technical writing"
        description="Notes on distributed systems, ML infrastructure, and lessons from production engineering."
      />
      <div className="container-page py-12 md:py-16">
        {articles.length === 0 ? (
          <InDevelopment what="Articles will appear here as they're written — nothing auto-generated." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {articles.map(({ meta }) => (
              <Link key={meta.slug} href={`/writing/${meta.slug}`} className="block h-full">
                <Card as="article" className="h-full p-5 hover:border-border-strong">
                  <div className="flex items-center gap-3 text-xs text-subtle">
                    <time dateTime={meta.date}>{meta.date}</time>
                    {meta.readingMinutes && <span>· {meta.readingMinutes} min read</span>}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-ink">{meta.title}</h2>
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
