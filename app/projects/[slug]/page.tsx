import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, isShowcaseSlug } from "@/content";
import { projectDetailBySlug } from "@/content";
import { ProjectDetailView } from "@/components/projects/project-detail-view";

type Params = { slug: string };

export const dynamicParams = false;

// Showcase slugs are served as static sites via next.config rewrites, so they
// are excluded here to avoid generating a conflicting detail page.
export function generateStaticParams(): Params[] {
  return projects
    .filter((p) => !isShowcaseSlug(p.slug))
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return { title: "Project not found" };
  return { title: project.title, description: project.summary };
}

export default async function ProjectPage({
  params
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) notFound();
  const detail = projectDetailBySlug(slug);

  return (
    <div className="container-page py-12 md:py-16">
      <Link href="/projects" className="text-sm text-muted hover:text-ink">
        ← Projects
      </Link>
      <div className="mt-6">
        <ProjectDetailView project={project} detail={detail} />
      </div>
    </div>
  );
}
