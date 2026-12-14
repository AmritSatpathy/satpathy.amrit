import type { Experience, ImpactMetric } from "./types";

/**
 * Professional experience. Facts (titles, dates, achievements) are taken
 * verbatim-in-substance from Amrit's role-specific resumes and not embellished.
 *
 * Amazon SDE II ended Jun 2026 (Amrit left to begin the NUS master's). The
 * timeline merges the strongest verified bullets across the resume variants;
 * a few bullets appear on only one variant and are included where they add
 * concrete, quantified detail.
 */

export const experience: Experience[] = [
  {
    company: "Amazon",
    location: "Bangalore, India",
    relevance: { general: 95, mle: 90, research: 85, scientist: 85 },
    roles: [
      {
        title: "Software Development Engineer II",
        start: "Mar 2025",
        end: "Jun 2026",
        summary:
          "Generative-AI application tooling and payment-risk data pipelines.",
        technologies: [
          "Amazon Bedrock",
          "Amazon Kendra",
          "MCP",
          "Generative AI",
          "Data pipelines",
          "Python"
        ],
        items: [
          {
            title: "Generative-AI application security review tool",
            description:
              "Built an ASR automation tool integrating Amazon Bedrock, Kendra, and an MCP server into a knowledge base over engineering assets. It drafts design diagrams, threat models, privacy, code-review, and incident-response documentation — cutting review time from ~2 weeks to ~2 days (80%) across a 40+ application pilot.",
            caseStudy: "genai-security-review",
            technologies: ["Amazon Bedrock", "Amazon Kendra", "MCP"]
          },
          {
            title: "Payment-risk telemetry pipelines",
            description:
              "Developed scalable browser-telemetry and device-data collection pipelines supporting payment risk assessment and frictionless card authentication across 10 European markets.",
            caseStudy: "latency-metrics",
            technologies: ["Data pipelines", "Python"]
          }
        ]
      },
      {
        title: "Software Development Engineer I",
        start: "Jul 2022",
        end: "Mar 2025",
        summary:
          "Operational intelligence, ML monitoring, fraud-detection performance, and secure integrations.",
        technologies: [
          "AWS Lambda",
          "Step Functions",
          "AWS Graviton",
          "JDK 17",
          "Amazon S3",
          "Athena",
          "AWS CDK",
          "OAuth2",
          "A/B testing"
        ],
        items: [
          {
            title: "JDK 17 migration of a fraud-detection service",
            description:
              "Migrated a critical fraud-detection service from end-of-life JDK 8 to JDK 17 and tuned the JVM for Graviton, cutting latency 32% (25.62 → 17.41 ms), raising throughput 50% (22K → 33K TPM), and reducing GC pauses ~71%.",
            caseStudy: "jdk17-migration",
            technologies: ["JDK 17", "JVM tuning"]
          },
          {
            title: "AWS Graviton (ARM64) fleet migration",
            description:
              "Led a phased ARM64 migration with canary deployments and stress tests, raising per-host throughput (42K → 73.5K TPM), cutting Auto Scaling Groups from 45 to 18, and reducing active memory ~95%.",
            caseStudy: "graviton-migration",
            technologies: ["AWS Graviton", "Auto Scaling"]
          },
          {
            title: "Logging cost optimization",
            description:
              "Migrated high-volume logs to compressed S3 storage and Athena analytics, saving ~$300K annually while keeping logs queryable for investigations.",
            caseStudy: "logging-cost-optimization",
            technologies: ["Amazon S3", "Athena"]
          },
          {
            title: "Event-driven ticket enrichment",
            description:
              "Designed an event-driven operational-intelligence framework (SNS, Lambda, Step Functions) with an Amazon Lookout for Metrics anomaly-correlation module, saving ~10–15 minutes of root-causing per relevant incident.",
            caseStudy: "ticket-enrichment",
            technologies: ["AWS Lambda", "Step Functions", "Lookout for Metrics"]
          },
          {
            title: "ML operational-insights reliability",
            description:
              "Hardened an NLP-powered insights platform serving 100+ resolver groups with automated model-quality monitoring (alerts below 95% accuracy) and data-augmentation alerts — contributing to 500+ fewer high-severity tickets.",
            caseStudy: "ml-insights-tool",
            technologies: ["ML monitoring"]
          },
          {
            title: "Serverless alarming framework",
            description:
              "Built a reusable, cross-account CloudWatch alarming framework (Link / Sink / Alarming via CDK) for a 7-service serverless payment platform, so new marketplaces onboard by replicating configuration.",
            caseStudy: "serverless-alarming",
            technologies: ["AWS CDK", "CloudWatch"]
          },
          {
            title: "A/B testing & geolocation migration",
            description:
              "Upgraded A/B testing and experiment-allocation infrastructure across two payment services, and used controlled traffic migration to swap a legacy geolocation dependency for a secure OAuth2 + IPv6 replacement while monitoring for regressions.",
            caseStudy: "geolocation-migration",
            technologies: ["A/B testing", "OAuth2"]
          },
          {
            title: "OAuth2 + TLS secure integrations",
            description:
              "Implemented secure distributed service integrations with OAuth2 and TLS (inbound and outbound), building reusable authentication components and backward-compatible authorization.",
            caseStudy: "oauth2-migration",
            technologies: ["OAuth2", "TLS"]
          }
        ]
      },
      {
        title: "System Development Engineer Intern",
        start: "Jan 2022",
        end: "Jul 2022",
        technologies: ["Python", "Amazon Comprehend", "NLP"],
        items: [
          {
            title: "NLP support-ticket classification",
            description:
              "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
            caseStudy: "ticket-classification",
            technologies: ["Amazon Comprehend", "NLP"]
          }
        ]
      }
    ]
  }
];

/**
 * Verified impact metrics, per role. Each role surfaces up to four metrics
 * drawn from that resume variant. Every value is resume-sourced; links point
 * to the relevant case study where one exists, else the experience timeline.
 */
import type { RoleId } from "./types";

const M = {
  docEffort: {
    id: "doc-effort",
    value: "80%",
    label: "Doc effort cut (GenAI security tool)",
    href: "/experience/genai-security-review"
  },
  latency: {
    id: "latency",
    value: "32%",
    label: "Fraud-service latency cut (JDK 17)",
    href: "/experience/jdk17-migration"
  },
  throughput: {
    id: "throughput",
    value: "+50%",
    label: "Fraud-service throughput (JDK 17)",
    href: "/experience/jdk17-migration"
  },
  fleet: {
    id: "fleet",
    value: "73.5K",
    label: "Tx/min per host after Graviton migration",
    href: "/experience/graviton-migration"
  },
  engDays: {
    id: "eng-days",
    value: "66",
    label: "Engineer-days/yr saved (scaling automation)",
    href: "/experience/scaling-automation"
  },
  cost: {
    id: "cost",
    value: "$300K",
    label: "Annual logging savings",
    href: "/experience/logging-cost-optimization"
  },
  tickets: {
    id: "tickets",
    value: "5K+",
    label: "Support tickets automated",
    href: "/experience/ticket-classification"
  },
  markets: {
    id: "markets",
    value: "10",
    label: "European markets served (payment telemetry)",
    href: "/experience"
  },
  resolvers: {
    id: "resolvers",
    value: "100+",
    label: "Resolver groups (NLP insights platform)",
    href: "/experience"
  },
  incident: {
    id: "incident",
    value: "10–15 min",
    label: "Saved per incident (anomaly correlation)",
    href: "/experience"
  },
  experience: {
    id: "experience",
    value: "4 yrs",
    label: "Engineering experience at Amazon"
  }
} satisfies Record<string, ImpactMetric>;

/**
 * The four headline metrics shown on the homepage for EVERY role — the
 * strongest, most recognizable wins across GenAI, performance, cost, and NLP.
 */
export const topHighlights: ImpactMetric[] = [
  M.docEffort,
  M.latency,
  M.cost,
  M.tickets
];

/**
 * A role-specific achievement shown on the homepage: a short title, an
 * expanded prose description, and the case study it links to.
 */
export interface RelevantItem {
  title: string;
  description: string;
  /** Case study slug; the homepage links to /experience/<caseStudy>. */
  caseStudy: string;
  /**
   * Which Amazon role this bullet sits under on the résumé. Drives the group
   * header; may differ from the linked case study's own role field.
   */
  roleTitle: "SDE II" | "SDE I" | "SDE Intern";
}

/**
 * Relevant experience shown beneath the headline metrics, tailored per role
 * and drawn from the matching resume. Each links to its full case study.
 */
export const relevantExperienceByRole: Record<RoleId, RelevantItem[]> = {
  // AI Engineer resume (SDE II: GenAI tool, telemetry; SDE I: event-driven
  // ops intelligence, NLP insights platform, OAuth2/TLS; Intern: Comprehend).
  general: [
    {
      title: "Generative AI application security review tool",
      description:
        "Built a generative AI-powered application security review automation tool using Amazon Bedrock, Kendra and MCP, reducing documentation effort by 80% in pilot deployments.",
      caseStudy: "genai-security-review",
      roleTitle: "SDE II"
    },
    {
      title: "Browser telemetry & device data pipelines",
      description:
        "Developed scalable browser telemetry and device data collection pipelines supporting payment risk assessment and frictionless card authentication across 10 European markets.",
      caseStudy: "latency-metrics",
      roleTitle: "SDE II"
    },
    {
      title: "Event-driven operational intelligence framework",
      description:
        "Designed an event-driven operational intelligence framework using AWS Lambda, SNS and Step Functions, integrating Amazon Lookout for Metrics for automated anomaly correlation, saving 10–15 minutes per relevant incident.",
      caseStudy: "ticket-enrichment",
      roleTitle: "SDE I"
    },
    {
      title: "NLP-powered operational insights platform",
      description:
        "Enhanced an NLP-powered operational insights platform serving 100+ resolver groups, implementing automated model-quality monitoring and data augmentation alerts.",
      caseStudy: "ml-insights-tool",
      roleTitle: "SDE I"
    },
    {
      title: "Secure distributed service integrations",
      description:
        "Implemented secure distributed service integrations using OAuth2 and TLS, developing reusable authentication components and backward-compatible authorization mechanisms.",
      caseStudy: "oauth2-migration",
      roleTitle: "SDE I"
    },
    {
      title: "NLP support-ticket classification",
      description:
        "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
      caseStudy: "ticket-classification",
      roleTitle: "SDE Intern"
    }
  ],

  // Machine Learning Engineer resume (SDE II: telemetry, GenAI tool; SDE I:
  // model-accuracy alerts, fraud JDK17+Graviton, logs->S3/Athena; Intern).
  mle: [
    {
      title: "Browser telemetry & device data pipelines",
      description:
        "Developed scalable browser telemetry and device data collection pipelines supporting payment risk assessment and frictionless card authentication across 10 European markets.",
      caseStudy: "latency-metrics",
      roleTitle: "SDE II"
    },
    {
      title: "Generative AI application security review tool",
      description:
        "Built a generative AI-powered application security review automation tool using Amazon Bedrock, Kendra and MCP, reducing documentation effort by 80% in pilot deployments.",
      caseStudy: "genai-security-review",
      roleTitle: "SDE II"
    },
    {
      title: "Automated model-accuracy monitoring",
      description:
        "Implemented automated alerts for model accuracy below 95% and data augmentation needs in an NLP insights system serving 100+ resolver groups.",
      caseStudy: "ml-insights-tool",
      roleTitle: "SDE I"
    },
    {
      title: "Fraud-detection service modernization",
      description:
        "Modernized a fraud detection microservice with JDK 17 and AWS Graviton, reducing measured latency by 32% and increasing throughput by 50%.",
      caseStudy: "jdk17-migration",
      roleTitle: "SDE I"
    },
    {
      title: "Logging cost optimization",
      description:
        "Migrated high-volume logs to compressed S3 storage and Athena based analytics, saving $300K annually while improving access to operational data.",
      caseStudy: "logging-cost-optimization",
      roleTitle: "SDE I"
    },
    {
      title: "NLP support-ticket classification",
      description:
        "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
      caseStudy: "ticket-classification",
      roleTitle: "SDE Intern"
    }
  ],

  // Research Engineer resume (SDE II: telemetry, GenAI tool; SDE I: fraud
  // JDK17+Graviton, ARM64 fleet migration, capacity automation, cross-account
  // observability; Intern).
  research: [
    {
      title: "Browser telemetry & device data pipelines",
      description:
        "Developed scalable browser telemetry and device data collection pipelines supporting payment risk assessment and frictionless card authentication across 10 European markets.",
      caseStudy: "latency-metrics",
      roleTitle: "SDE II"
    },
    {
      title: "Generative AI application security review tool",
      description:
        "Built a generative AI-powered application security review automation tool using Amazon Bedrock, Kendra and MCP, reducing documentation effort by 80% in pilot deployments.",
      caseStudy: "genai-security-review",
      roleTitle: "SDE II"
    },
    {
      title: "Fraud-service JDK 17 + Graviton optimization",
      description:
        "Optimized a production fraud detection microservice through native JDK 17 and AWS Graviton migration, reducing latency by 32% (25.62 ms to 17.41 ms) and increasing throughput by 50% (22K to 33K transactions/min).",
      caseStudy: "jdk17-migration",
      roleTitle: "SDE I"
    },
    {
      title: "ARM64 fleet migration",
      description:
        "Led ARM64 fleet migration, conducting phased canary deployments and stress tests, increasing per-host throughput from 42K to 73.5K transactions/min in one region and saving $11K annually.",
      caseStudy: "graviton-migration",
      roleTitle: "SDE I"
    },
    {
      title: "Capacity planning & benchmarking automation",
      description:
        "Automated capacity planning and scheduled performance benchmarking across three distributed services, saving 66 engineer-days annually in peak capacity preparation.",
      caseStudy: "scaling-automation",
      roleTitle: "SDE I"
    },
    {
      title: "Cross-account observability infrastructure",
      description:
        "Designed reusable cross-account observability infrastructure using AWS CDK and CloudWatch to support monitoring of distributed serverless applications.",
      caseStudy: "serverless-alarming",
      roleTitle: "SDE I"
    },
    {
      title: "NLP support-ticket classification",
      description:
        "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
      caseStudy: "ticket-classification",
      roleTitle: "SDE Intern"
    }
  ],

  // Applied Scientist resume (SDE II: telemetry, GenAI tool; SDE I: A/B
  // testing/experiment allocation, model-accuracy monitoring, anomaly
  // correlation; Intern).
  scientist: [
    {
      title: "Browser telemetry & device data pipelines",
      description:
        "Developed scalable browser telemetry and device data collection pipelines supporting payment risk assessment and frictionless card authentication across 10 European markets.",
      caseStudy: "latency-metrics",
      roleTitle: "SDE II"
    },
    {
      title: "Generative AI application security review tool",
      description:
        "Developed a generative AI-powered application security review tool integrating Amazon Bedrock, Kendra and MCP, reducing documentation effort by 80% in pilot deployments.",
      caseStudy: "genai-security-review",
      roleTitle: "SDE II"
    },
    {
      title: "A/B testing & experiment allocation",
      description:
        "Upgraded A/B testing and experiment allocation infrastructure across two payment services; employed controlled traffic migration to evaluate a replacement geolocation dependency and monitor performance regressions.",
      caseStudy: "ab-testing-upgrade",
      roleTitle: "SDE I"
    },
    {
      title: "Automated model-accuracy monitoring",
      description:
        "Implemented automated model accuracy monitoring and data augmentation alerts for an NLP-powered operational insights platform serving 100+ resolver groups.",
      caseStudy: "ml-insights-tool",
      roleTitle: "SDE I"
    },
    {
      title: "Automated anomaly correlation",
      description:
        "Developed an automated anomaly correlation framework using Amazon Lookout for Metrics to identify downstream dependency anomalies, saving 10–15 minutes per relevant incident.",
      caseStudy: "ticket-enrichment",
      roleTitle: "SDE I"
    },
    {
      title: "NLP support-ticket classification",
      description:
        "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
      caseStudy: "ticket-classification",
      roleTitle: "SDE Intern"
    }
  ]
};

export function relevantExperienceForRole(role: RoleId): RelevantItem[] {
  return relevantExperienceByRole[role] ?? relevantExperienceByRole.general;
}
