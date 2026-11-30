import type { Experience, ImpactMetric } from "./types";

/**
 * Professional experience. Facts (titles, dates, achievements) come from the
 * existing site/resume and are not embellished.
 *
 * Amazon SDE II ended Jun 2026 (Amrit left to begin the NUS master's); the
 * previous site showed "Present". Dates are confirmed, not provisional.
 */

export const experience: Experience[] = [
  {
    company: "Amazon",
    location: "Bangalore, India",
    relevance: { general: 90, mle: 85, research: 70, scientist: 75 },
    roles: [
      {
        title: "Software Development Engineer II",
        start: "Mar 2025",
        end: "Jun 2026",
        summary:
          "Backend and applied-ML work on payments and security systems.",
        highlights: [
          "Built a data pipeline and service to extract browser signals feeding payment ML models, enabling frictionless transaction classification.",
          "Built services on foundation models trained on internal code to answer security questions in natural language."
        ],
        technologies: [
          "Java",
          "Python",
          "AWS",
          "Foundation models",
          "Data pipelines"
        ],
        caseStudy: "payment-ml-pipeline"
      },
      {
        title: "Software Development Engineer I",
        start: "Jul 2022",
        end: "Mar 2025",
        highlights: [
          "Designed CloudWatch-based alarming with CDK, cutting incident response time ~30% and improving availability to 99.999%.",
          "Migrated logging architecture to Amazon S3 + Athena, reducing cost by ~$1M annually.",
          "Hardened service onboarding with OAuth2 and TLS, mitigating ~80% of known vulnerabilities."
        ],
        technologies: [
          "AWS CDK",
          "CloudWatch",
          "Amazon S3",
          "Athena",
          "OAuth2",
          "TLS"
        ],
        caseStudy: "logging-cost-optimization"
      },
      {
        title: "Software Development Engineer Intern",
        start: "Jan 2022",
        end: "Jul 2022",
        highlights: [
          "Built an NLP support-ticket classifier with Amazon Comprehend, reducing manual triage by 5K+ tickets and saving 300+ engineering hours."
        ],
        technologies: ["Python", "Amazon Comprehend", "NLP"],
        caseStudy: "ticket-classification"
      }
    ]
  },
  {
    company: "JetLeads",
    location: "Remote",
    relevance: { general: 40, mle: 45, research: 40, scientist: 45 },
    roles: [
      {
        title: "Data Science Intern",
        start: "May 2020",
        end: "Jun 2020",
        highlights: [
          "Built an email-response automation system using Python and sentiment analysis; IMAP integration with NLTK and TextBlob scoring."
        ],
        technologies: ["Python", "NLTK", "TextBlob", "IMAP"]
      }
    ]
  }
];

/**
 * Verified impact metrics from the existing site/resume. Each may link to a
 * case study anchor for recruiters who want the detail behind the number.
 */
export const impactMetrics: ImpactMetric[] = [
  { id: "experience", value: "~4.5 yrs", label: "Engineering experience" },
  {
    id: "cost",
    value: "$1M",
    label: "Annual cost reduction",
    href: "/experience/logging-cost-optimization"
  },
  {
    id: "availability",
    value: "99.999%",
    label: "Service availability",
    // No published case study yet (the HA study is a draft) — link to the timeline.
    href: "/experience"
  },
  {
    id: "tickets",
    value: "5K+",
    label: "Support tickets automated",
    href: "/experience/ticket-classification"
  }
];
