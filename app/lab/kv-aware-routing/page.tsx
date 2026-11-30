import type { Metadata } from "next";
import Link from "next/link";
import dynamic from "next/dynamic";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "KV-aware LLM request routing",
  description:
    "An interactive, deterministic simulation comparing LLM inference request-routing strategies — cache hit rate, throughput, and tail latency."
};

// Lazy-load the heavy interactive client component so it doesn't weigh on
// initial navigation; the page shell and header render immediately.
const KvRoutingLab = dynamic(
  () => import("@/components/lab/kv-routing-lab").then((m) => m.KvRoutingLab),
  {
    loading: () => (
      <p className="py-16 text-center text-sm text-muted">Loading simulation…</p>
    )
  }
);

export default function KvRoutingLabPage() {
  return (
    <>
      <PageHeader
        eyebrow="Lab · Simulation"
        title="KV-aware LLM request routing"
        description="An illustrative, deterministic simulation — not a production load balancer and not a claim of real GPU benchmarks. Adjust parameters and compare how routing strategy changes cache reuse, latency, and load balance."
      />
      <div className="container-page py-10">
        <div className="mb-6 flex flex-wrap gap-4 text-sm">
          <Link href="/lab" className="text-muted hover:text-ink">← All labs</Link>
          <Link href="/writing/prefix-caching" className="text-accent hover:underline">
            Read the background article →
          </Link>
        </div>
        <KvRoutingLab />
      </div>
    </>
  );
}
