import type { CaseStudy } from "./types";

/**
 * Engineering case studies — the detailed record of Amrit's Amazon work.
 *
 * Content is generalized from Amrit's own project write-ups. It avoids
 * confidential internal service names and proprietary implementation detail;
 * architectures are illustrative. Metrics are Amrit's own, as stated in his
 * project records. `draft: true` hides a study from production.
 *
 * Ordering here is roughly reverse-chronological / by prominence; the
 * experience page sorts the displayed set by the active role's relevance.
 */

export const caseStudies: CaseStudy[] = [
  {
    slug: "genai-security-review",
    title: "Generative-AI application security review automation",
    company: "Amazon",
    role: "SDE II",
    period: "2025 - 2026",
    technologies: ["Amazon Bedrock", "Amazon Kendra", "MCP", "Generative AI"],
    relatedSkills: ["RAG", "MCP", "Amazon Bedrock", "Amazon Kendra"],
    relevance: { general: 98, mle: 85, research: 72, scientist: 72 },
    summary:
      "A generative-AI tool that automates application security reviews with Amazon Bedrock, Kendra, and MCP — cutting documentation time from ~2 weeks to ~2 days per application (80% reduction) in pilots.",
    problem:
      "Every application must pass a comprehensive security review before deployment: design diagrams, threat models, privacy-compliance review, automated code review, and incident-response planning, ending in a RED/YELLOW/GREEN risk rating. Producing that documentation took roughly two weeks per application.",
    context:
      "The review draws on scattered engineering assets. The goal was an assistant that builds a knowledge base from those assets and drafts review documentation, grounded in retrieved sources, with humans reviewing and fine-tuning the output.",
    contribution: [
      "Built the ASR automation tool integrating Amazon Kendra (retrieval over engineering assets), an MCP server (controlled tool + context access), and Amazon Bedrock (generation).",
      "Automated portions of design-diagram, threat-model, privacy, code-review, and incident-response documentation.",
      "Kept a human in the loop: the tool drafts, engineers review and fine-tune before submission."
    ],
    architecture: {
      title: "Grounded ASR assistant (generalized)",
      nodes: [
        { id: "assets", label: "Engineering assets", group: "source", responsibility: "Design docs, code, runbooks." },
        { id: "kendra", label: "Knowledge base (Kendra)", group: "retrieve", responsibility: "Indexes + retrieves relevant context." },
        { id: "mcp", label: "MCP server", group: "retrieve", responsibility: "Controlled tool + context access." },
        { id: "bedrock", label: "Generation (Bedrock)", group: "generate", responsibility: "Drafts review documentation." },
        { id: "review", label: "Human review", group: "sink", responsibility: "Fine-tune before submission." }
      ],
      edges: [
        { from: "assets", to: "kendra", label: "index" },
        { from: "kendra", to: "bedrock", label: "context" },
        { from: "mcp", to: "bedrock", label: "tools" },
        { from: "bedrock", to: "review", label: "draft" }
      ]
    },
    decisions: [
      { decision: "Retrieval-grounded generation", rationale: "Keeps drafts tied to real engineering assets rather than free-form output." },
      { decision: "MCP for tool/context access", rationale: "Controlled, auditable access instead of ad-hoc integration." },
      { decision: "Human-in-the-loop", rationale: "Security documentation must be reviewed; the tool drafts, it doesn't decide." }
    ],
    impact: [
      { metric: "80% effort reduction", detail: "~2 weeks → ~2 days of documentation per application." },
      { metric: "40+ applications piloted", detail: "Across 3 teams." },
      { metric: "80+ weeks of effort saved", detail: "On profiling tasks across the pilot." }
    ],
    lessons: [
      "Grounding a foundation model in real retrieval is what made the drafts trustworthy enough to save review time.",
      "Keeping a human reviewing the output was essential for a security-critical workflow."
    ]
  },

  {
    slug: "serverless-alarming",
    title: "Serverless alarming & cross-account observability framework",
    company: "Amazon",
    role: "SDE I",
    period: "2024 - 2025",
    technologies: ["AWS CDK", "CloudWatch", "Lambda", "API Gateway", "DynamoDB"],
    relatedSkills: ["Observability", "AWS CDK", "Distributed systems"],
    relevance: { general: 85, mle: 70, research: 72, scientist: 65 },
    summary:
      "A reusable, modular monitoring framework for a new serverless payment platform (7 Tier-1 microservices), using CloudWatch cross-account observability so client- and server-side metrics could be alarmed together at no extra cost.",
    problem:
      "A monolithic payment service was being rebuilt as many serverless microservices. The old monitoring system was hard to maintain and replicate; the new platform needed alarms that were consistent, reusable, and easy to duplicate when new marketplaces launched.",
    context:
      "Client-side and server-side metrics lived in separate AWS accounts, so comprehensive alarms had to span accounts. The first microservice (Registration) needed to become the blueprint for the other six.",
    constraints: [
      "Alarms must combine client-side and server-side metrics across accounts.",
      "New marketplaces should onboard by replicating configuration, not rewriting it.",
      "Delivered as reviewable infrastructure-as-code."
    ],
    contribution: [
      "Used CloudWatch cross-account observability to make metrics/logs/traces from one account visible in others at no additional cost.",
      "Designed three CDK components: a Link resource (emits metrics per microservice), a Sink resource (aggregates per microservice), and a centralized Alarming resource (creates alarms on collected metrics).",
      "Built a Gateway proof of concept covering AWS-service metrics (Lambda, API Gateway, DynamoDB) and custom service-emitted metrics.",
      "Wrote setup, alarm-creation, change-management, and troubleshooting documentation."
    ],
    architecture: {
      title: "Link → Sink → Alarming (generalized)",
      nodes: [
        { id: "svc", label: "Microservice (Link)", group: "emit", responsibility: "Emits metrics from its metrics package." },
        { id: "sink", label: "Sink account", group: "aggregate", responsibility: "Receives + aggregates metrics per service." },
        { id: "alarm", label: "Alarming stack", group: "alarm", responsibility: "Central alarms/monitors over collected metrics." }
      ],
      edges: [
        { from: "svc", to: "sink", label: "cross-account" },
        { from: "sink", to: "alarm", label: "metrics" }
      ]
    },
    decisions: [
      { decision: "Single deployment pipeline for all microservices", rationale: "Lower maintenance overhead than one pipeline per service." },
      { decision: "Centralized reusable alarming package", rationale: "Consistency and scalability across services and marketplaces." },
      { decision: "Modular design", rationale: "Easy replication across environments and marketplaces." }
    ],
    impact: [
      { metric: "Marketplace onboarding by replication", detail: "New marketplaces onboard by duplicating the alarm configuration." },
      { metric: "Holistic monitoring at no extra cost", detail: "Cross-account visibility combined client + server metrics." },
      { metric: "Adopted as a template", detail: "Other teams replicated the Gateway proof of concept for their microservices." }
    ],
    lessons: [
      "Designing the first service as a reusable blueprint paid off across the other six.",
      "Cross-account observability removed a real blind spot without adding cost."
    ]
  },

  {
    slug: "ticket-enrichment",
    title: "Automated ticket enrichment (event-driven)",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2024",
    technologies: ["AWS Lambda", "SNS", "Step Functions", "Amazon Lookout for Metrics", "AWS CDK"],
    relatedSkills: ["Step Functions", "Observability", "Distributed systems"],
    relevance: { general: 80, mle: 78, research: 75, scientist: 80 },
    summary:
      "An event-driven serverless tool that enriches on-call tickets with consolidated diagnostic data, including an anomaly-correlation module (Amazon Lookout for Metrics), saving ~10–15 minutes of root-causing per ticket.",
    problem:
      "On-call engineers handled ~550 tickets/month, manually checking dashboards and logs (~30 min/ticket) to root-cause issues. They needed a tool that gathered relevant data automatically and posted it to the ticket.",
    contribution: [
      "Designed and built the tool from scratch on an event-driven serverless architecture.",
      "SNS topic subscribed to the ticket queue for create/modify events; a Lambda processed events and decided required actions; a Step Functions state machine orchestrated modular processing steps.",
      "Implemented an anomaly-detection module with Amazon Lookout for Metrics that correlated anomalies with downstream dependencies and posted findings to the ticket."
    ],
    architecture: {
      title: "Event-driven enrichment (generalized)",
      nodes: [
        { id: "queue", label: "Ticket queue", group: "source", responsibility: "Create/modify events." },
        { id: "sns", label: "SNS topic", group: "ingest", responsibility: "Fan-out ticket events." },
        { id: "lambda", label: "Router Lambda", group: "process", responsibility: "Decides required actions." },
        { id: "sfn", label: "Step Functions", group: "process", responsibility: "Orchestrates modular steps." },
        { id: "l4m", label: "Anomaly module (L4M)", group: "process", responsibility: "Correlates anomalies to dependencies." },
        { id: "ticket", label: "Ticket correspondence", group: "sink", responsibility: "Findings posted back." }
      ],
      edges: [
        { from: "queue", to: "sns" },
        { from: "sns", to: "lambda" },
        { from: "lambda", to: "sfn", label: "orchestrate" },
        { from: "sfn", to: "l4m" },
        { from: "l4m", to: "ticket", label: "post findings" }
      ]
    },
    decisions: [
      { decision: "Modular processing steps", rationale: "Teams can add their own troubleshooting modules without touching the core." }
    ],
    impact: [
      { metric: "~10–15 min saved per ticket", detail: "By automating dependency correlation." },
      { metric: "Extensible by other teams", detail: "Modular design let teams add custom processing modules." }
    ],
    lessons: [
      "An event-driven, modular design turned a one-off automation into a platform other teams extended."
    ]
  },

  {
    slug: "jdk17-migration",
    title: "JDK 17 migration of a fraud-detection service",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2024",
    technologies: ["JDK 17", "JVM tuning", "AWS Graviton", "Canary deploys"],
    relatedSkills: ["Performance Optimization", "Distributed systems"],
    relevance: { general: 82, mle: 82, research: 92, scientist: 68 },
    summary:
      "Migrated a critical fraud-detection service from end-of-life JDK 8 to JDK 17, then tuned the JVM for Graviton — cutting latency 32% (25.62 ms → 17.41 ms) and improving throughput 50% (22K → 33K TPM).",
    problem:
      "The service ran on JDK 8, which was approaching end of life. JDK 17 offered performance, new language features, and continued security updates.",
    constraints: [
      "No change to fraud-decision behavior.",
      "Validated under stress before promotion.",
      "Reversible, phased rollout."
    ],
    contribution: [
      "Chose a direct JDK 17 migration over a compatibility shim to avoid known runtime issues in a high-traffic service.",
      "Applied an automated migration tool package-by-package, then manually fixed incompatibilities (parameterized test annotations, method-reference changes).",
      "Upgraded the service startup framework to support JDK 17.",
      "Deployed to non-production, baked for days, then promoted through canary with stress tests.",
      "Tuned JVM settings (code cache, Project Lilliput) for Graviton hosts post-migration."
    ],
    tradeoffs: [
      { chose: "Direct migration", over: "A compatibility shim", because: "The shim had known runtime issues at this service's traffic level." }
    ],
    impact: [
      { metric: "32% latency reduction", detail: "25.62 ms → 17.41 ms (with Graviton tuning)." },
      { metric: "50% throughput improvement", detail: "22K → 33K TPM; ~20% CPU reduction." },
      { metric: "~32% active-memory reduction" },
      { metric: "~71% fewer GC pauses, 59% less GC pause time", detail: "~$7K annual infrastructure savings." }
    ],
    lessons: [
      "Baking in non-prod and promoting through canary with stress tests made an EOL-runtime migration safe.",
      "Most of the latency win came after JVM tuning for the target (Graviton) hardware."
    ]
  },

  {
    slug: "graviton-migration",
    title: "AWS Graviton (ARM64) migration of a fraud-detection service",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2024",
    technologies: ["AWS Graviton", "ARM64", "Auto Scaling", "Canary deploys"],
    relatedSkills: ["Performance Optimization", "Distributed systems", "Cost optimization"],
    relevance: { general: 80, mle: 80, research: 90, scientist: 66 },
    summary:
      "Migrated a critical fraud-detection service from Intel x86 to AWS Graviton (ARM64) as part of a cost initiative — raising per-host throughput (16K→25K and 42K→73.5K TPM), cutting Auto Scaling Groups from 45 to 18, and saving ~$11K/yr.",
    problem:
      "A critical fraud-detection service ran on Intel x86 hosts; Graviton (ARM) offered better performance and efficiency, and migration supported a company-wide cost-cutting initiative.",
    contribution: [
      "Built the service's deployment artifacts for ARM64 (AL2_aarch64).",
      "Compared CPU/memory/network metrics of current hosts against Graviton options.",
      "Migrated non-production regions first and monitored for regressions.",
      "Migrated production in phases: a canary host with comprehensive stress tests, then the full fleet, with constant dashboard + change-management monitoring."
    ],
    architecture: {
      title: "Phased ARM64 migration (generalized)",
      nodes: [
        { id: "x86", label: "x86 fleet", group: "before", responsibility: "Baseline." },
        { id: "nonprod", label: "Non-prod ARM64", group: "migrate", responsibility: "Migrated + monitored first." },
        { id: "canary", label: "ARM64 canary", group: "migrate", responsibility: "Stress-tested single host." },
        { id: "fleet", label: "ARM64 fleet", group: "after", responsibility: "Full migration." }
      ],
      edges: [
        { from: "x86", to: "nonprod", label: "first" },
        { from: "nonprod", to: "canary", label: "then" },
        { from: "canary", to: "fleet", label: "promote" }
      ]
    },
    impact: [
      { metric: "16K→25K and 42K→73.5K TPM per host", detail: "Higher throughput per host; ~$11K annual savings." },
      { metric: "Auto Scaling Groups 45 → 18", detail: "6 per region." },
      { metric: "~33% lower memory utilization", detail: "Across all regions." },
      { metric: "~95% lower active memory", detail: "7.5 GB → 350 MB; ~33% fewer GC cycles." }
    ],
    lessons: [
      "Migrating non-prod regions and a canary host first de-risked the fleet-wide ARM64 move."
    ]
  },

  {
    slug: "oauth2-migration",
    title: "OAuth2 + TLS authentication migration",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2024",
    technologies: ["OAuth2", "TLS", "Application Load Balancer", "Guava", "Java"],
    relatedSkills: ["OAuth2 / TLS", "Distributed systems"],
    relevance: { general: 78, mle: 60, research: 60, scientist: 60 },
    summary:
      "Onboarded a fraud-detection service to the org's OAuth2 platform with end-to-end TLS, for both inbound and outbound calls — resolving a heap-memory issue from client creation with a cached, thread-safe client store.",
    problem:
      "The service wasn't on the OAuth2 auth platform, lacked TLS, and couldn't make authenticated inbound/outbound calls. A prior load-balancer migration complicated the TLS requirement.",
    contribution: [
      "Inbound: terminated TLS at the Application Load Balancer (avoiding reverting the prior infra migration), opened an HTTPS port, created target groups/listeners, attached TLS certificates, and added an OAuth2 authorizer alongside the legacy one for backward compatibility.",
      "Outbound: built a custom ClientBuilder (the delegated one didn't support OAuth2 credentials).",
      "Fixed heap-memory issues from repeated client creation with a Guava LoadingCache for client reuse, a ConcurrentHashMap thread-safe store, and a singleton for credential fetching."
    ],
    decisions: [
      { decision: "Terminate TLS at the load balancer", rationale: "Avoided reverting a previous infrastructure migration." },
      { decision: "Dual authorizers during migration", rationale: "Backward compatibility while dependents cut over." }
    ],
    impact: [
      { metric: "End-to-end TLS", detail: "For all service traffic." },
      { metric: "EU Digital Markets Act compliance", detail: "Achieved for the service's calls." }
    ],
    lessons: [
      "Caching and reusing auth clients (not creating one per call) was the fix for the heap pressure.",
      "Dual authorizers let dependents migrate without a flag day."
    ]
  },

  {
    slug: "geolocation-migration",
    title: "Geolocation dependency migration with A/B traffic shift",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2024",
    technologies: ["OAuth2", "IAM", "A/B testing", "IPv6"],
    relatedSkills: ["A/B testing", "OAuth2 / TLS", "Distributed systems"],
    relevance: { general: 76, mle: 68, research: 60, scientist: 85 },
    summary:
      "Replaced a 15+ year-old, plaintext, IPv4-only geolocation dependency of a Tier-1 payment service with a secure OAuth2 + IPv6 service, shifting traffic gradually via A/B testing with regression monitoring.",
    problem:
      "A Tier-1 payment service depended on a legacy geolocation service with no proper authentication, no IPv6, and plaintext IP input. A secure replacement (OAuth2, IPv6) was available.",
    contribution: [
      "Created a reusable OAuth2 client wrapper for other dependencies migrating to the same auth platform.",
      "Configured IAM role credentials and marketplace-specific logic (e.g. India compliance) selecting credentials by fleet configuration.",
      "Used A/B testing to migrate gradually: all customers on legacy (control), then incrementally shifted to the new service (treatment), monitoring for regressions."
    ],
    decisions: [
      { decision: "A/B-controlled traffic shift", rationale: "Catch regressions on a small slice before full migration." }
    ],
    impact: [
      { metric: "Eliminated plaintext-service vulnerabilities" },
      { metric: "Added IPv6 support", detail: "Future-proofing the dependency." },
      { metric: "Reusable OAuth2 client wrapper", detail: "Leveraged by later dependency migrations." }
    ],
    lessons: [
      "Treating the migration as an experiment (control/treatment) made a risky dependency swap measurable."
    ]
  },

  {
    slug: "oauth2-vip-alarms",
    title: "OAuth2 VIP production-readiness & alarming",
    company: "Amazon",
    role: "SDE I",
    period: "2024 - 2025",
    technologies: ["OAuth2", "Load testing", "CloudWatch", "Load balancing"],
    relatedSkills: ["OAuth2 / TLS", "Observability"],
    relevance: { general: 70, mle: 55, research: 55, scientist: 58 },
    summary:
      "Verified production-readiness of a Tier-1 payment service's new OAuth2 endpoints — endpoint availability, load-balancer parity, partition parity, and throttling behavior — then added load tests and proactive alarms.",
    problem:
      "A Tier-1 payment service had been onboarded to OAuth2, but no end-to-end tests validated load handling and no production monitoring existed for the OAuth2 endpoints.",
    contribution: [
      "Verified OAuth2 endpoints existed across all stages and regions.",
      "Confirmed equal host counts behind OAuth2 and legacy VIPs, and equal partitions for balanced load.",
      "Confirmed throttling was customer-ID based (not VIP/host based), so it was safe during a traffic shift.",
      "Built load tests against the OAuth2 VIPs and set up monitors/alarms for proactive notification."
    ],
    impact: [
      { metric: "Mitigated risk from growing OAuth2 traffic", detail: "From dependent services." },
      { metric: "Ongoing regression detection", detail: "Via load tests." },
      { metric: "EU Digital Markets Act compliance", detail: "Smooth migration under compliance requirements." }
    ],
    lessons: [
      "Checking host/partition parity and throttling semantics up front prevented surprises during the traffic shift."
    ]
  },

  {
    slug: "latency-metrics",
    title: "Cross-architecture latency metrics",
    company: "Amazon",
    role: "SDE I",
    period: "2024 - 2025",
    technologies: ["CloudWatch", "Lambda", "Clickstream", "postMessage"],
    relatedSkills: ["Observability", "Distributed systems"],
    relevance: { general: 72, mle: 60, research: 60, scientist: 78 },
    summary:
      "Built comparable latency metrics across a legacy and a new serverless payment architecture — client-side timing in the legacy UI (incl. cross-frame messaging for secure iframes) and server-side timing in the new gateway.",
    problem:
      "During the migration from a legacy to a serverless architecture, the team needed to compare latency to catch regressions — but the legacy system lacked client-side metrics and the new system lacked server-side metrics.",
    contribution: [
      "Client-side (legacy): captured timestamps in browser session storage via existing clickstream infra and computed latency from user action to page render; for secure payment flows in isolated iframes, used cross-frame messaging (postMessage) to pass timing from child to parent.",
      "Server-side (new): instrumented the gateway's forwarder Lambda, extracted dimensions (ClientId, MarketplaceId, SurfaceType), and measured request-to-response round-trip time.",
      "Wrote unified documentation comparing metrics across both systems."
    ],
    impact: [
      { metric: "Proactive regression detection", detail: "During the architectural migration." },
      { metric: "Single source of truth", detail: "Unified latency comparison across both systems." }
    ],
    lessons: [
      "Measuring the same thing on both sides of a migration is what makes 'did we regress?' answerable."
    ]
  },

  {
    slug: "ml-insights-tool",
    title: "ML operational-insights tool reliability",
    company: "Amazon",
    role: "SDE I",
    period: "2022 - 2024",
    technologies: ["ML monitoring", "Data pipelines", "Alerting"],
    relatedSkills: ["Model evaluation", "Observability"],
    relevance: { general: 75, mle: 85, research: 65, scientist: 90 },
    summary:
      "Hardened an ML-powered operational-insights tool serving 100+ resolver groups: automated model-quality alerts below 95% accuracy, kept data fresh, and fixed breakages — contributing to 500+ fewer high-sev tickets and 1000+ engineer-hours saved.",
    problem:
      "The tool suffered model-accuracy degradation with insufficient data, manual data-refresh needs, complex onboarding, and occasional breakdowns as more engineers contributed.",
    contribution: [
      "Built an automated module that detects when model accuracy drops below 95%, logs the affected customer, and files a ticket prompting data augmentation.",
      "Manually refreshed data and onboarded customers when the automated pipeline was unavailable.",
      "As the original developer, diagnosed and fixed breakages introduced by other contributors."
    ],
    impact: [
      { metric: "Trustworthy insights", detail: "Maintained high model accuracy for teams." },
      { metric: "100+ resolver groups served", detail: "With reliable uptime." },
      { metric: "500+ high-sev tickets eliminated, 1000+ engineer-hours saved" }
    ],
    lessons: [
      "An automatic accuracy guard (alert + data-augmentation ticket) kept the model trustworthy without constant manual checks."
    ]
  },

  {
    slug: "scaling-automation",
    title: "Peak scaling automation",
    company: "Amazon",
    role: "SDE I",
    period: "2024 - 2025",
    technologies: ["Capacity planning", "Stress testing", "Automation"],
    relatedSkills: ["Distributed systems", "Performance Optimization"],
    relevance: { general: 74, mle: 66, research: 72, scientist: 66 },
    summary:
      "Automated the manual peak-scaling workflow (stress tests → host-count math → orders → capacity overrides) by onboarding three services to an internal scaling platform, saving ~66 engineer-days per year.",
    problem:
      "Peak scaling was manual and error-prone: running stress tests, computing host counts from forecasts, placing orders, and setting capacity overrides.",
    contribution: [
      "Ran a proof of concept during a sales event to evaluate two internal automation tools; selected the one whose algorithms fit our requirements (the other was being deprecated).",
      "Onboarded three services to the automated scaling platform.",
      "Found a scaling-factor discrepancy and determined a 1.2x multiplier aligned automated results with manual calculations.",
      "Scheduled biweekly automated stress tests (alternating service groups) to keep throughput data current without disrupting deployments."
    ],
    impact: [
      { metric: "~66 engineer-days/yr saved", detail: "By automating manual scaling tasks." },
      { metric: "Eliminated human error", detail: "During peak preparation." },
      { metric: "Ongoing throughput visibility", detail: "Via scheduled stress tests." }
    ],
    lessons: [
      "Reconciling the automated tool against manual math (the 1.2x factor) was what made teams trust the automation."
    ]
  },

  {
    slug: "peak-readiness",
    title: "Peak readiness & resilience engineering",
    company: "Amazon",
    role: "SDE I",
    period: "2023 - 2025",
    technologies: ["Load testing", "Chaos testing", "Lambda", "CI/CD"],
    relatedSkills: ["Distributed systems", "Observability"],
    relevance: { general: 70, mle: 60, research: 68, scientist: 60 },
    summary:
      "Served as Peak Czar across services: fixed a CI/CD classloader conflict, researched AZ redundancy and chaos testing for serverless, repaired load tests, ran tier evaluation, and owned peak scaling.",
    problem:
      "Ahead of peak traffic, services need scaling, stress/chaos/load testing, and tier evaluation to handle surges without disruption.",
    contribution: [
      "Fixed a classloader conflict (LinkageError) in the merge-from-live pipeline via classloader-exclusion annotations.",
      "Researched AZ redundancy for Lambda (confirmed multi-AZ by default) and documented VPC subnet requirements for HA.",
      "Fixed failing load tests caused by a NullPointerException on a missing widget state (added a null guard).",
      "Determined managed serverless infra doesn't need traditional chaos testing; ran tier evaluation by incrementally disabling VIPs and measuring payment-journey impact.",
      "As Peak Czar, computed host requirements from stress tests + forecasts and placed orders/overrides."
    ],
    impact: [
      { metric: "No major disruptions at peak" },
      { metric: "Unblocked CI/CD", detail: "For ongoing development." },
      { metric: "Documented serverless resilience patterns", detail: "For the team." }
    ],
    lessons: [
      "Much of 'resilience' for managed serverless is confirming what the platform already guarantees and documenting it."
    ]
  },

  {
    slug: "ab-testing-upgrade",
    title: "A/B testing framework upgrade",
    company: "Amazon",
    role: "SDE I",
    period: "2024 - 2025",
    technologies: ["A/B testing", "IAM", "Amazon S3", "Java"],
    relatedSkills: ["A/B testing", "Distributed systems"],
    relevance: { general: 68, mle: 62, research: 60, scientist: 82 },
    summary:
      "Upgraded two Tier-1 payment services from a deprecated A/B allocation provider (1.6) to 1.8 — lower-latency thick-client allocation, built-in exposure control, and serverless compatibility.",
    problem:
      "Two services ran on a deprecated A/B allocation provider; the new version offered lower latency, exposure control, and compatibility with the serverless architecture.",
    contribution: [
      "Discovered the previously-used allocation method was now private and migrated to the new Factory Method pattern.",
      "Created IAM roles for fetching allocation data from S3 and updated builds for the thick-client setup.",
      "Applied the same changes to both affected services."
    ],
    impact: [
      { metric: "Lower allocation latency", detail: "Thick client vs. service calls." },
      { metric: "Built-in exposure control", detail: "No longer needs two experiments to gate traffic." },
      { metric: "Serverless-compatible A/B testing" }
    ],
    lessons: [
      "Moving allocation into a thick client removed a per-request service call from a latency-sensitive path."
    ]
  },

  {
    slug: "logging-cost-optimization",
    title: "Logging architecture migration & cost optimization",
    company: "Amazon",
    role: "SDE I",
    period: "2022 - 2025",
    technologies: ["Amazon S3", "Athena", "AWS CDK", "CloudWatch"],
    relatedSkills: ["Cost optimization", "Observability", "S3 / Athena"],
    relevance: { general: 72, mle: 75, research: 55, scientist: 60 },
    summary:
      "Migrated high-volume logs to compressed S3 storage and Athena analytics, saving ~$300K annually while keeping logs queryable for investigations.",
    problem:
      "Log storage and query costs scaled with volume to a material line item, while teams still needed ad-hoc historical queries for debugging and audits.",
    context:
      "A high-throughput service emitting large volumes of operational logs, queried irregularly but needing retention for investigation and compliance.",
    constraints: [
      "Logs must remain queryable for investigations, not just archived.",
      "Migration had to avoid gaps in log coverage.",
      "Delivered as reviewable infrastructure-as-code."
    ],
    contribution: [
      "Migrated logs to compressed object storage with a serverless query layer.",
      "Expressed the infrastructure as CDK so it was reproducible and reviewable.",
      "Validated query paths against real investigation workflows before cutover."
    ],
    decisions: [
      { decision: "Object storage + serverless SQL", rationale: "Decouples storage cost from query cost; pay for queries only when investigating." },
      { decision: "Infrastructure as code (CDK)", rationale: "Reproducible, reviewable, safe to evolve." }
    ],
    tradeoffs: [
      { chose: "On-demand query latency", over: "Always-hot indexing", because: "Investigations are infrequent; constant indexing wasn't justified." }
    ],
    impact: [
      { metric: "~$300K annual cost reduction" },
      { metric: "Logs stayed queryable", detail: "Via Athena." }
    ],
    lessons: [
      "Matching the cost model to the access pattern beat optimizing the storage tier alone."
    ]
  },

  {
    slug: "ticket-classification",
    title: "NLP support-ticket classification & triage automation",
    company: "Amazon",
    role: "SDE Intern",
    period: "2022",
    technologies: ["Python", "Amazon Comprehend", "NLP"],
    relatedSkills: ["NLP", "Amazon Comprehend", "Python"],
    relevance: { general: 66, mle: 72, research: 62, scientist: 74 },
    summary:
      "Built an Amazon Comprehend NLP pipeline to classify 5,000+ operational tickets, saving 300+ engineering hours in manual triage.",
    problem:
      "Operational tickets were triaged by hand, which was slow and consumed significant engineering time.",
    contribution: [
      "Built a text classifier using a managed NLP service (Amazon Comprehend) to categorize incoming tickets.",
      "Integrated it into the triage flow so routing happened automatically."
    ],
    impact: [
      { metric: "5,000+ tickets classified" },
      { metric: "300+ engineering hours saved" }
    ],
    lessons: [
      "A managed NLP service was the pragmatic choice for a bounded classification task on an intern timeline."
    ]
  }
];

/** Published (non-draft) case studies. */
export const publishedCaseStudies = caseStudies.filter((c) => !c.draft);

export function caseStudyBySlug(slug: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.slug === slug && !c.draft);
}
