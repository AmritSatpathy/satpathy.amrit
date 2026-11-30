import Link from "next/link";
import type { ReactNode } from "react";

/**
 * An honest "in development" state for sections whose full platform ships in a
 * later phase. This is deliberately not filler content: it states what the
 * section will hold and offers a real next step, so the nav link is never dead.
 */
export function InDevelopment({
  what,
  children,
  backHref = "/",
  backLabel = "Back home"
}: {
  what: string;
  children?: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="container-page py-16 md:py-20">
      <div className="max-w-xl">
        <span className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
          <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
          In active development
        </span>
        <p className="mt-5 leading-relaxed text-muted">{what}</p>
        {children}
        <div className="mt-8">
          <Link href={backHref} className="text-sm font-medium text-accent hover:underline">
            {backLabel} →
          </Link>
        </div>
      </div>
    </div>
  );
}
