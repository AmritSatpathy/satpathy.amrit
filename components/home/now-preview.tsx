import Link from "next/link";
import { now } from "@/content";
import { Section } from "@/components/ui/primitives";

/** A compact preview of the /now page, limited to a few current items. */
export function NowPreview() {
  const preview = now.entries.slice(0, 3);
  return (
    <div className="container-page border-t border-border">
      <Section eyebrow="Current activity" title="What I'm doing now">
        <dl className="grid gap-6 sm:grid-cols-3">
          {preview.map((entry) => (
            <div key={entry.heading}>
              <dt className="text-sm font-semibold text-ink">{entry.heading}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted">
                {entry.items[0]}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex items-center gap-4 text-sm">
          <Link href="/now" className="font-medium text-accent hover:underline">
            See the full Now page →
          </Link>
          <span className="text-subtle">Updated {now.updated}</span>
        </div>
      </Section>
    </div>
  );
}
