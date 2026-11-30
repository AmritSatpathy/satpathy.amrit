import type { SkillGroup } from "./types";

/**
 * Skills grouped by domain. No proficiency bars or percentages — skills are
 * presented as evidence-backed capabilities. `developing: true` marks areas
 * currently being built up (e.g. during the master's) vs. used in production.
 */

export const skillGroups: SkillGroup[] = [
  {
    id: "languages",
    label: "Programming languages",
    skills: ["Python", "Java", "C++", "SQL", "R"]
  },
  {
    id: "software-engineering",
    label: "Software engineering",
    skills: ["API design", "OAuth2 / TLS", "Testing", "CI/CD"]
  },
  {
    id: "distributed-systems",
    label: "Distributed systems",
    skills: ["High availability", "Observability", "Cost optimization", "Caching"]
  },
  {
    id: "cloud",
    label: "Cloud & infrastructure",
    skills: ["AWS S3", "CloudWatch", "Athena", "AWS CDK", "Docker"]
  },
  {
    id: "ml",
    label: "Machine learning",
    skills: ["Scikit-learn", "Pandas", "NumPy", "Amazon Comprehend", "NLP"]
  },
  {
    id: "deep-learning",
    label: "Deep learning",
    skills: ["TensorFlow", "Keras", "CNNs", "RNNs / LSTM", "Attention"]
  },
  {
    id: "ml-systems",
    label: "ML systems",
    skills: ["Data pipelines", "LLM inference", "KV caching", "Request routing"],
    developing: true
  },
  {
    id: "math",
    label: "Mathematical foundations",
    skills: ["Linear algebra", "Probability", "Statistics", "Optimization"]
  },
  {
    id: "research",
    label: "Research & experimentation",
    skills: ["Paper reproduction", "Ablation studies", "Evaluation design"],
    developing: true
  }
];
