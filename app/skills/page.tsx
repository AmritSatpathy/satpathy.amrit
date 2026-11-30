import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SkillsMap } from "@/components/skills/skills-map";

export const metadata: Metadata = {
  title: "Skills",
  description:
    "An evidence-based view of Amrit Satpathy's technical skills, linked to real work."
};

export default function SkillsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Skills"
        title="Skills & evidence"
        description="Capabilities linked to the projects, case studies, and experience that back them — no proficiency bars, just the work."
      />
      <div className="container-page py-12 md:py-16">
        <SkillsMap />
      </div>
    </>
  );
}
