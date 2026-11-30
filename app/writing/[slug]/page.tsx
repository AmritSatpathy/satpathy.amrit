import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  articleEntryBySlug,
  publishedArticles
} from "@/content/articles/registry";
import { Tag } from "@/components/ui/primitives";
import { ReadingProgress } from "@/components/reading/reading-progress";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return publishedArticles.map((a) => ({ slug: a.meta.slug }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = articleEntryBySlug(slug);
  if (!entry) return { title: "Article not found" };
  return {
    title: entry.meta.title,
    description: entry.meta.description
  };
}

export default async function ArticlePage({
  params
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const entry = articleEntryBySlug(slug);
  if (!entry) notFound();

  const { default: Body } = await entry.load();
  const { meta } = entry;

  return (
    <>
      <ReadingProgress />
      <div className="container-page py-12 md:py-16">
        <Link href="/writing" className="text-sm text-muted hover:text-ink">
          ← Writing
        </Link>
        <article className="mt-6">
          <header className="border-b border-border pb-6">
            <div className="flex flex-wrap items-center gap-3 text-xs text-subtle">
              <time dateTime={meta.date}>{meta.date}</time>
              {meta.readingMinutes && <span>· {meta.readingMinutes} min read</span>}
              <span>· {meta.category.replace(/-/g, " ")}</span>
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">
              {meta.title}
            </h1>
            <p className="mt-3 max-w-2xl text-lg text-muted">{meta.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {meta.tags.map((t) => (
                <Tag key={t}>{t}</Tag>
              ))}
            </div>
          </header>
          <div className="mx-auto mt-6 max-w-2xl">
            <Body />
          </div>
        </article>
      </div>
    </>
  );
}
