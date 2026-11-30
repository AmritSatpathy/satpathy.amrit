import type { Profile, NavItem, FocusArea, SocialLink } from "./types";

/**
 * Canonical personal information. This is the single source of truth for
 * name, contact details, social links, and the resume URL. All values are
 * taken from the existing site/resume — none are invented.
 */

export const RESUME_URL =
  "https://amritsat-resume.s3.ap-southeast-2.amazonaws.com/AmritSatpathy1Pager.pdf";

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
  headline: "Software engineer working toward ML & AI systems",
  tagline: "Building intelligent systems that scale.",
  intro:
    "Former Amazon SDE II with ~4.5 years building scalable backend and data systems, now pursuing a Master's in Data Science & Machine Learning at NUS. I work at the intersection of distributed systems, machine learning, and AI research.",
  location: "Singapore",
  email: "satpathy.amrit@gmail.com",
  phone: "+91 7683982955",
  availability:
    "Exploring ML / research engineering internships and university research collaborations.",
  social,
  resumeUrl: RESUME_URL
};

/**
 * Navigation. `primary` items appear in the navbar; the rest live in the
 * command palette and footer so the navbar stays uncluttered.
 */
export const navigation: NavItem[] = [
  { label: "Home", href: "/", primary: true },
  { label: "Experience", href: "/experience", primary: true },
  { label: "Projects", href: "/projects", primary: true },
  { label: "Research", href: "/research", primary: true },
  { label: "Lab", href: "/lab", primary: true },
  { label: "About", href: "/about", primary: true },
  { label: "Skills", href: "/skills", primary: false },
  { label: "Writing", href: "/writing", primary: false },
  { label: "Now", href: "/now", primary: false },
  { label: "Contact", href: "/contact", primary: false },
  { label: "Resume", href: "/resume", primary: false }
];

/**
 * Current technical focus areas. Referenced by role configs so each role can
 * surface a relevant subset without duplicating copy.
 */
export const focusAreas: FocusArea[] = [
  {
    id: "ml-systems",
    label: "ML systems",
    blurb:
      "Infrastructure that makes models reliable and cheap to serve at scale."
  },
  {
    id: "distributed-systems",
    label: "Distributed systems",
    blurb:
      "High-availability services, data pipelines, and cost-aware architecture."
  },
  {
    id: "efficient-inference",
    label: "Efficient AI inference",
    blurb:
      "Caching, routing, batching, and quantization for lower-latency LLM serving."
  },
  {
    id: "research-engineering",
    label: "Research engineering",
    blurb: "Reproducing papers and turning research ideas into working systems."
  },
  {
    id: "applied-ml",
    label: "Applied machine learning",
    blurb: "Shipping ML that solves a concrete production problem."
  }
];
