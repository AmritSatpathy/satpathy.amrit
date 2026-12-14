import { bio, education } from "@/content";
import { Eyebrow } from "@/components/ui/primitives";

/**
 * Homepage "about" block. Carries the first-person bio narrative alongside an
 * education column (mirrors the About page layout).
 */
export function NowPreview() {
  return (
    <section className="border-t border-border">
      <div className="container-page py-16 md:py-20">
        <Eyebrow className="mb-4">About</Eyebrow>
        <h2 className="mb-10 text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          A bit about me
        </h2>

        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr]">
          <article className="max-w-prose space-y-5 text-muted [&_p]:leading-relaxed">
            {bio.map((para) => (
              <p key={para.slice(0, 32)}>{para}</p>
            ))}
          </article>

          <aside>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">
              Education
            </h3>
            <ul className="space-y-4">
              {education.map((e) => (
                <li key={e.school}>
                  <p className="font-medium text-ink">{e.school}</p>
                  <p className="text-sm text-muted">{e.degree}</p>
                  <p className="font-mono text-xs text-subtle">{e.period}</p>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
