import type { CaseStudy } from "./types";

/**
 * Engineering case studies.
 *
 * Content is generalized from Amrit's resume. It deliberately avoids
 * confidential Amazon details: no internal service names, proprietary
 * architecture, customer data, or internal code. Architectures are illustrative
 * and generic. Only verified, publicly stated metrics are used.
 *
 * `draft: true` keeps a case study out of production until it has enough
 * verified detail (see CONTENT_GAPS.md).
 */

export const caseStudies: CaseStudy[] = [
  {
    slug: "logging-cost-optimization",
    title: "Logging architecture migration & cost optimization",
    company: "Amazon",
    role: "SDE I",
    period: "2022 - 2025",
    technologies: ["Amazon S3", "Athena", "AWS CDK", "CloudWatch"],
    relatedSkills: ["Cost optimization", "Observability", "Amazon S3", "Athena"],
    relevance: { general: 90, mle: 75, research: 55, scientist: 60 },
    summary:
      "Migrated a high-volume logging pipeline to an S3 + Athena architecture, cutting annual cost by ~$1M while keeping logs queryable.",
    problem:
      "Log storage and query costs scaled with volume to the point of being a material line item, while teams still needed ad-hoc historical queries for debugging and audits.",
    context:
      "A high-throughput service emitting large volumes of operational logs, queried irregularly but needing retention for investigation and compliance.",
    constraints: [
      "Logs must remain queryable for investigations, not just archived.",
      "Migration had to avoid gaps in log coverage.",
      "Changes delivered as reviewable infrastructure-as-code."
    ],
    contribution: [
      "Designed and implemented the migration to object storage with a serverless query layer.",
      "Expressed the infrastructure as CDK so it was reproducible and reviewable.",
      "Validated query paths against real investigation workflows before cutover."
    ],
    architecture: {
      title: "Before / after (generalized)",
      nodes: [
        { id: "svc", label: "Service", group: "source", responsibility: "Emits operational logs." },
        { id: "hot", label: "Hot log store", group: "before", responsibility: "Always-on indexed storage (costly at volume)." },
        { id: "s3", label: "Object storage (S3)", group: "after", responsibility: "Durable, low-cost log storage." },
        { id: "athena", label: "Serverless query (Athena)", group: "after", responsibility: "Pay-per-query SQL over stored logs." }
      ],
      edges: [
        { from: "svc", to: "hot", label: "before" },
        { from: "svc", to: "s3", label: "after" },
        { from: "s3", to: "athena", label: "query on demand" }
      ]
    },
    alternatives: [
      { option: "Keep everything in a hot, always-indexed store", why: "Simplest, but cost scales with volume — the core problem." },
      { option: "Archive to cold storage without a query layer", why: "Cheapest storage, but loses the ability to investigate historically." }
    ],
    decisions: [
      { decision: "Object storage + serverless SQL", rationale: "Decouples storage cost from query cost; you pay for queries only when investigating." },
      { decision: "Infrastructure as code (CDK)", rationale: "Reproducible, reviewable, and safe to evolve." }
    ],
    tradeoffs: [
      { chose: "On-demand query latency", over: "Always-hot indexing", because: "Investigations are infrequent; paying for constant indexing wasn't justified." }
    ],
    impact: [
      { metric: "~$1M annual cost reduction", detail: "Primary outcome of decoupling storage from query cost." },
      { metric: "Logs remained queryable", detail: "No loss of investigation capability." }
    ],
    lessons: [
      "Matching the cost model to the access pattern (rare queries) beat optimizing the storage tier alone.",
      "Expressing infra as code made a sensitive migration reviewable and reversible."
    ]
  },
  {
    slug: "ticket-classification",
    title: "NLP support-ticket classification & triage automation",
    company: "Amazon",
    role: "SDE Intern",
    period: "2022",
    technologies: ["Python", "Amazon Comprehend", "NLP"],
    relatedProjects: [],
    relatedSkills: ["NLP", "Amazon Comprehend", "Python"],
    relevance: { general: 70, mle: 80, research: 65, scientist: 80 },
    summary:
      "Built an NLP classifier to route support tickets automatically, removing thousands of tickets from manual triage.",
    problem:
      "Support tickets were triaged by hand, which was slow and consumed significant engineering time.",
    context:
      "A steady inflow of free-text support tickets that needed categorizing before they reached the right owner.",
    contribution: [
      "Built a text classifier using a managed NLP service to categorize incoming tickets.",
      "Integrated it into the triage flow so routing happened automatically."
    ],
    architecture: {
      title: "Triage flow (generalized)",
      nodes: [
        { id: "ticket", label: "Incoming ticket", group: "source" },
        { id: "clf", label: "NLP classifier", group: "process", responsibility: "Predicts category from free text." },
        { id: "route", label: "Automated routing", group: "sink", responsibility: "Sends the ticket to the right queue." }
      ],
      edges: [
        { from: "ticket", to: "clf" },
        { from: "clf", to: "route", label: "category" }
      ]
    },
    impact: [
      { metric: "5K+ tickets automated", detail: "Removed from manual triage." },
      { metric: "300+ engineering hours saved" }
    ],
    lessons: [
      "A managed NLP service was the pragmatic choice for an intern-timeline project with a clear, bounded classification task."
    ]
  },

  // --- Drafts: excluded from production until details are verified ---
  {
    slug: "high-availability",
    title: "High-availability service engineering",
    company: "Amazon",
    role: "SDE I",
    period: "2022 - 2025",
    draft: true,
    technologies: ["AWS CDK", "CloudWatch"],
    summary:
      "CloudWatch-based alarming via CDK improving availability to 99.999% and cutting incident response ~30%.",
    relevance: { general: 80, mle: 60, research: 45, scientist: 50 }
  },
  {
    slug: "payment-ml-pipeline",
    title: "Payment-related ML data pipeline",
    company: "Amazon",
    role: "SDE II",
    period: "2025 - 2026",
    draft: true,
    technologies: ["Python", "Data pipelines"],
    summary:
      "Pipeline extracting browser signals to feed payment ML models for frictionless transaction classification.",
    relevance: { general: 80, mle: 90, research: 70, scientist: 80 }
  }
];

/** Published (non-draft) case studies. */
export const publishedCaseStudies = caseStudies.filter((c) => !c.draft);

export function caseStudyBySlug(slug: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.slug === slug && !c.draft);
}
