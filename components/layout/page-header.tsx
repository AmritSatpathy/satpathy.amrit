import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/primitives";

/** Consistent page header used across route pages. */
export function PageHeader({
  eyebrow,
  title,
  description
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="border-b border-border">
      <div className="container-page py-14 md:py-16">
        {eyebrow && <Eyebrow className="mb-4">{eyebrow}</Eyebrow>}
        <h1 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 max-w-2xl text-muted">{description}</p>
        )}
      </div>
    </div>
  );
}
