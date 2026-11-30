"use client";

import Link from "next/link";
import { featuredProjectsForRole } from "@/content";
import { useRole } from "@/components/role/role-provider";
import { Section } from "@/components/ui/primitives";
import { ProjectCard } from "@/components/projects/project-card";

/**
 * Featured work for the homepage. Pulls role-relevant featured projects; if
 * none are featured for a role it simply renders nothing rather than an empty
 * shell.
 */
export function FeaturedWork() {
  const { role } = useRole();
  const featured = featuredProjectsForRole(role, 3);
  if (featured.length === 0) return null;

  return (
    <div className="container-page border-t border-border">
      <Section
        eyebrow="Featured work"
        title="Selected projects"
        description="A mix of professional, academic, and ongoing experimental work."
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
        <div className="mt-8">
          <Link href="/projects" className="text-sm font-medium text-accent hover:underline">
            View all projects →
          </Link>
        </div>
      </Section>
    </div>
  );
}
