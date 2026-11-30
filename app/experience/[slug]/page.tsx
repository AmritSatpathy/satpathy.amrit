import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { caseStudyBySlug, publishedCaseStudies } from "@/content";
import { CaseStudyView } from "@/components/case-study/case-study-view";

type Params = { slug: string };

// Only published case studies get routes; any other slug 404s automatically.
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return publishedCaseStudies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const study = caseStudyBySlug(slug);
  if (!study) return { title: "Case study not found" };
  return {
    title: study.title,
    description: study.summary
  };
}

export default async function CaseStudyPage({
  params
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const study = caseStudyBySlug(slug);
  if (!study) notFound();

  return (
    <div className="container-page py-12 md:py-16">
      <Link
        href="/experience"
        className="text-sm text-muted hover:text-ink"
      >
        ← Experience
      </Link>
      <div className="mt-6">
        <CaseStudyView study={study} />
      </div>
    </div>
  );
}
