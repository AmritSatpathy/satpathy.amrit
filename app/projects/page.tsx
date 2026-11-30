import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectsExplorer } from "@/components/projects/projects-explorer";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Machine learning, ML systems, and software engineering projects by Amrit Satpathy."
};

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Projects"
        title="Projects & experiments"
        description="Filterable by category and searchable. Ordering adapts to the selected role. Older work is kept in the archive rather than removed."
      />
      <div className="container-page py-12">
        <ProjectsExplorer />
      </div>
    </>
  );
}
