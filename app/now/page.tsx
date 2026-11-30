import type { Metadata } from "next";
import { now } from "@/content";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Now",
  description: "What Amrit Satpathy is studying, building, and researching right now."
};

export default function NowPage() {
  return (
    <>
      <PageHeader
        eyebrow="Now"
        title="What I'm doing now"
        description={`A snapshot of current focus. Last updated ${now.updated}.`}
      />
      <div className="container-page py-12 md:py-16">
        <div className="grid gap-8 md:grid-cols-2">
          {now.entries.map((entry) => (
            <section key={entry.heading}>
              <h2 className="text-lg font-semibold text-ink">{entry.heading}</h2>
              <ul className="mt-3 space-y-2">
                {entry.items.map((item) => (
                  <li
                    key={item}
                    className="relative pl-4 text-sm leading-relaxed text-muted before:absolute before:left-0 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-accent"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
