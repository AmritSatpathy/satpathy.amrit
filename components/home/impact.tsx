import Link from "next/link";
import { impactMetrics } from "@/content";
import { Eyebrow } from "@/components/ui/primitives";

/**
 * Verified impact metrics. Metrics with an `href` link to the relevant
 * experience/case study; others render as plain stats.
 */
export function Impact() {
  return (
    <section className="border-b border-border bg-surface-2/40">
      <div className="container-page py-14">
        <Eyebrow className="mb-8">Professional impact</Eyebrow>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-border bg-border md:grid-cols-4">
          {impactMetrics.map((m) => {
            const body = (
              <div className="flex h-full flex-col gap-1 bg-surface p-5 transition-colors group-hover:bg-surface-2">
                <dt className="text-2xl font-semibold tracking-tight text-ink md:text-3xl">
                  {m.value}
                </dt>
                <dd className="text-sm text-muted">{m.label}</dd>
              </div>
            );
            return m.href ? (
              <Link key={m.id} href={m.href} className="group block">
                {body}
              </Link>
            ) : (
              <div key={m.id} className="group">
                {body}
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
