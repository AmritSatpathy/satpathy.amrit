import type { Metadata } from "next";
import { education, profile } from "@/content";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "About",
  description: `About ${profile.name}: engineering background, the move into ML and AI, and current focus.`
};

/**
 * About page. Written in a plain first-person voice from verified facts only.
 * Personal motivations/hobbies are intentionally not invented; placeholders for
 * those live in CONTENT_GAPS.md, not here.
 */
export default function AboutPage() {
  return (
    <>
      <PageHeader eyebrow="About" title="Background" />
      <div className="container-page grid gap-12 py-12 md:grid-cols-[1.4fr_1fr] md:py-16">
        <article className="max-w-prose space-y-5 text-muted [&_p]:leading-relaxed">
          <p>
            I spent roughly four and a half years as a software engineer at
            Amazon, finishing as an SDE II. Most of that work was backend and
            data systems: high-availability services, observability, and the
            kind of cost and reliability engineering that only shows up when a
            system runs at scale.
          </p>
          <p>
            Two projects pulled me toward machine learning. One was a data
            pipeline feeding payment ML models; the other used foundation
            models to answer security questions in natural language. Building
            the systems around models made me want to understand the models
            themselves, and to work closer to where the research happens.
          </p>
          <p>
            That is why I left to pursue a Master&apos;s in Data Science and
            Machine Learning at NUS. I&apos;m using it to shore up the
            foundations — statistics, optimization, deep learning — while
            keeping one foot in the production-systems world I came from.
          </p>
          <p>
            Right now my interests sit at the intersection of distributed
            systems and ML: efficient LLM inference, caching and request
            routing, and the infrastructure that makes models practical to
            serve. The goal is to end up somewhere that values both the
            engineering and the research.
          </p>
        </article>

        <aside className="space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">
              Education
            </h2>
            <ul className="space-y-4">
              {education.map((e) => (
                <li key={e.school}>
                  <p className="font-medium text-ink">{e.school}</p>
                  <p className="text-sm text-muted">{e.degree}</p>
                  <p className="font-mono text-xs text-subtle">{e.period}</p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
