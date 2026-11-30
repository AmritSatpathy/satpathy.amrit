"use client";

import { profile, social } from "@/content";
import { roles, resumeForRole } from "@/content/roles";
import { useRole } from "@/components/role/role-provider";
import { RoleSelector } from "@/components/role/role-selector";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/primitives";
import { SystemsDiagram } from "./systems-diagram";

/**
 * Hero. The professional summary and resume link respond to the selected role;
 * facts stay constant. Keeps decorative weight low: a single restrained
 * diagram representing systems x ML x research.
 */
export function Hero() {
  const { role } = useRole();
  const summary = roles[role].summary;
  const resume = resumeForRole(role);

  return (
    <section className="border-b border-border">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
        <div className="flex flex-col justify-center">
          <Eyebrow className="mb-6">{profile.headline}</Eyebrow>

          <h1 className="text-balance text-4xl font-semibold tracking-tight text-ink md:text-6xl">
            {profile.tagline}
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted">
            {summary}
          </p>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-subtle">
            {profile.intro}
          </p>

          {/* Pushed to the bottom so it lines up with the role selector. */}
          <div className="mt-8 flex flex-wrap items-center gap-3 md:mt-auto md:pt-10">
            <ButtonLink href="/projects">Explore my work</ButtonLink>
            <ButtonLink href={resume} variant="secondary" external>
              Download resume
            </ButtonLink>
          </div>
        </div>

        <div className="flex flex-col items-center">
          {/* The core grows to fill the available vertical space. */}
          <div className="flex w-full flex-1 items-center justify-center">
            <SystemsDiagram />
          </div>

          {/* Bottom block aligns with the left column's buttons. */}
          <div className="w-full max-w-[420px] md:mt-auto md:pt-10">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-subtle">
              View as
            </p>
            <RoleSelector />

            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
              {social.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    className="text-subtle underline-offset-4 hover:text-accent hover:underline"
                    {...(s.href.startsWith("http")
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
