import type { Profile, NavItem, SocialLink } from "./types";

/**
 * Canonical personal information. This is the single source of truth for
 * name, contact details, social links, and the resume URL. All values are
 * taken from the existing site/resume — none are invented.
 */

export const RESUME_URL =
  "https://amritsat-resume.s3.ap-southeast-2.amazonaws.com/AmritSatpathyAI.pdf";

export const social: SocialLink[] = [
  {
    label: "GitHub",
    href: "https://github.com/amritsatpathy",
    handle: "amritsatpathy"
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/amritsatpathy/",
    handle: "amritsatpathy"
  },
  {
    label: "Email",
    href: "mailto:satpathy.amrit@gmail.com",
    handle: "satpathy.amrit@gmail.com"
  }
];

export const profile: Profile = {
  name: "Amrit Satpathy",
  headline: "Former Amazon SDE II",
  tagline: "Building intelligent systems that scale.",
  intro:
    "Former Amazon SDE II with four years of software engineering experience across generative AI applications, NLP-powered systems, and scalable cloud infrastructure. NUS M.Sc. Data Science & Machine Learning candidate specializing in LLM applications, agentic workflows, and inference optimization.",
  location: "Singapore",
  email: "satpathy.amrit@gmail.com",
  phone: "+65 88076463",
  availability:
    "Exploring ML / AI / research engineering internships and university research collaborations.",
  social,
  resumeUrl: RESUME_URL
};

/**
 * First-person bio narrative. Single source of truth, shown in the homepage
 * "Current activity" section and on the About page. Plain, verified facts.
 */
export const bio: string[] = [
  "I spent four years as a software engineer at Amazon, finishing as an SDE II. The work spanned scalable cloud infrastructure, NLP-powered operational systems, and payment risk — the kind of reliability, performance, and cost engineering that only shows up when a system runs at scale.",
  "My last year pulled me firmly toward applied AI. I built a generative-AI tool for application security reviews on Amazon Bedrock, Kendra, and MCP, and worked on telemetry pipelines feeding payment-risk models. Grounding a foundation model in real retrieval, and giving it controlled tool access, is what made its output trustworthy — and it made me want to work closer to the models themselves.",
  "So I left to pursue an M.Sc. in Data Science and Machine Learning at NUS. I'm using it to strengthen the foundations — statistics, optimization, deep learning — while keeping one foot in the production-systems world I came from.",
  "My focus now is LLM applications, agentic workflows, and inference optimization: retrieval-augmented and agentic systems, KV-cache-aware request routing, efficient Transformer training, and the infrastructure that makes models practical to serve. The projects on this site are where I'm working those ideas out in the open."
];

/**
 * Navigation. `primary` items appear in the navbar; the rest live in the
 * command palette and footer so the navbar stays uncluttered.
 */
export const navigation: NavItem[] = [
  { label: "Home", href: "/", primary: true },
  { label: "Experience", href: "/experience", primary: true },
  { label: "Projects", href: "/projects", primary: true },
  { label: "Research", href: "/research", primary: true }
];

