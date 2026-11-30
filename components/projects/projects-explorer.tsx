"use client";

import { useMemo, useState } from "react";
import { projectsForRole } from "@/content";
import { useRole } from "@/components/role/role-provider";
import { ProjectCard } from "./project-card";
import { cn } from "@/lib/cn";
import type { ProjectCategory } from "@/content/types";

const categoryLabels: Record<ProjectCategory | "all", string> = {
  all: "All",
  "machine-learning": "Machine learning",
  "ml-systems": "ML systems",
  "distributed-systems": "Distributed systems",
  research: "Research",
  "applied-ai": "Applied AI",
  academic: "Academic",
  "software-engineering": "Software engineering",
  archived: "Archived"
};

/**
 * Client-side project explorer: search + category filter, ordered by the
 * active role's relevance. Keeps logic here so the page stays declarative.
 */
export function ProjectsExplorer() {
  const { role } = useRole();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProjectCategory | "all">("all");

  const all = useMemo(() => projectsForRole(role), [role]);

  const categories = useMemo(() => {
    const present = new Set(all.map((p) => p.category));
    return (["all", ...Array.from(present)] as (ProjectCategory | "all")[]).filter(
      (c) => c === "all" || present.has(c as ProjectCategory)
    );
  }, [all]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [all, category, query]);

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={cn(
                "rounded-[var(--radius-md)] border px-3 py-1.5 text-sm transition-colors",
                category === c
                  ? "border-accent text-accent"
                  : "border-border text-muted hover:text-ink"
              )}
            >
              {categoryLabels[c]}
            </button>
          ))}
        </div>
        <label className="relative md:w-64">
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects…"
            className="w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-subtle focus:border-accent focus:outline-none"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">
          No projects match that filter.
        </p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
