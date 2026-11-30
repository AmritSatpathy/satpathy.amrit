import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, StatusPill } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Lab",
  description:
    "Interactive ML and systems demonstrations by Amrit Satpathy — starting with KV-aware LLM request routing."
};

const labs = [
  {
    slug: "kv-aware-routing",
    title: "KV-aware LLM request routing",
    summary:
      "An interactive simulation comparing routing strategies (round robin, least-loaded, prefix-cache-aware, hybrid) for LLM inference and their effect on cache hit rate, throughput, and tail latency.",
    status: "experimental"
  }
];

export default function LabPage() {
  return (
    <>
      <PageHeader
        eyebrow="Interactive lab"
        title="ML & systems lab"
        description="Hands-on, browser-based simulations that demonstrate systems and ML ideas interactively. Depth over breadth: one polished demo at a time."
      />
      <div className="container-page py-12 md:py-16">
        <div className="grid gap-4 md:grid-cols-2">
          {labs.map((lab) => (
            <Link key={lab.slug} href={`/lab/${lab.slug}`} className="block">
              <Card as="article" className="h-full p-5 hover:border-border-strong">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-subtle">
                    Simulation
                  </span>
                  <StatusPill status={lab.status} />
                </div>
                <h2 className="mt-3 text-lg font-semibold text-ink">{lab.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{lab.summary}</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
