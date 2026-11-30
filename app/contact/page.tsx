import type { Metadata } from "next";
import { profile, social, RESUME_URL } from "@/content";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get in touch with Amrit Satpathy for research collaboration, internships, or networking."
};

/**
 * Contact page. No non-functional form (per the brief) — direct links only.
 * Resume uses the verified general resume URL.
 */
export default function ContactPage() {
  const reasons = [
    "Research collaboration enquiries",
    "ML / research-engineering internships",
    "Professional networking"
  ];

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Get in touch"
        description="The quickest way to reach me is email. I'm open to the following."
      />
      <div className="container-page grid gap-12 py-12 md:grid-cols-2 md:py-16">
        <div>
          <ul className="space-y-3">
            {reasons.map((r) => (
              <li
                key={r}
                className="relative pl-4 text-muted before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-accent"
              >
                {r}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={`mailto:${profile.email}`}>Email me</ButtonLink>
            <ButtonLink href={RESUME_URL} variant="secondary" external>
              Download resume
            </ButtonLink>
          </div>
        </div>

        <dl className="space-y-4">
          {social.map((s) => (
            <div key={s.label} className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
              <dt className="text-sm font-medium text-subtle">{s.label}</dt>
              <dd>
                <a
                  href={s.href}
                  className="text-ink hover:text-accent"
                  {...(s.href.startsWith("http")
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  {s.handle ?? s.href}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
