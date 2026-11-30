import type { SkillEvidence } from "./types";

/**
 * Evidence backing selected skills. Only skills with real supporting work are
 * listed — no evidence is invented. The skills map falls back gracefully for
 * skills without an entry (it simply shows no linked evidence).
 */

export const skillEvidence: SkillEvidence[] = [
  {
    skill: "Amazon S3",
    experience: ["Amazon — SDE I"],
    caseStudies: ["logging-cost-optimization"]
  },
  {
    skill: "Athena",
    experience: ["Amazon — SDE I"],
    caseStudies: ["logging-cost-optimization"]
  },
  {
    skill: "Cost optimization",
    experience: ["Amazon — SDE I"],
    caseStudies: ["logging-cost-optimization"]
  },
  {
    skill: "AWS CDK",
    experience: ["Amazon — SDE I"],
    caseStudies: ["logging-cost-optimization", "high-availability"]
  },
  {
    skill: "CloudWatch",
    experience: ["Amazon — SDE I"],
    caseStudies: ["high-availability"]
  },
  {
    skill: "NLP",
    experience: ["Amazon — SDE Intern", "JetLeads — Data Science Intern"],
    projects: ["toxic-comment-classifier"],
    caseStudies: ["ticket-classification"]
  },
  {
    skill: "Amazon Comprehend",
    experience: ["Amazon — SDE Intern"],
    caseStudies: ["ticket-classification"]
  },
  {
    skill: "Python",
    experience: ["Amazon", "JetLeads — Data Science Intern"],
    projects: ["pubg-win-predictor", "toxic-comment-classifier"]
  },
  {
    skill: "LLM inference",
    projects: ["kv-aware-routing"]
  },
  {
    skill: "KV caching",
    projects: ["kv-aware-routing"]
  },
  {
    skill: "Request routing",
    projects: ["kv-aware-routing"]
  },
  {
    skill: "Linear Algebra",
    coursework: ["VIT — Linear Algebra"]
  },
  {
    skill: "Computer Vision",
    coursework: ["VIT — Computer Vision"]
  }
];

export function evidenceForSkill(skill: string): SkillEvidence | undefined {
  return skillEvidence.find((e) => e.skill === skill);
}
