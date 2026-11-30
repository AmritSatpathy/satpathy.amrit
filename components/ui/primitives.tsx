import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Small uppercase label used above section headings. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-subtle",
        className
      )}
    >
      <span aria-hidden className="h-px w-8 bg-accent" />
      {children}
    </p>
  );
}

/** A content section with a consistent heading block. */
export function Section({
  id,
  eyebrow,
  title,
  description,
  children,
  className
}: {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("py-16 md:py-20", className)}>
      {(eyebrow || title || description) && (
        <header className="mb-10 max-w-2xl">
          {eyebrow && <Eyebrow className="mb-4">{eyebrow}</Eyebrow>}
          {title && (
            <h2 className="text-2xl font-semibold tracking-tight text-ink md:text-3xl">
              {title}
            </h2>
          )}
          {description && <p className="mt-3 text-muted">{description}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

/** A bordered surface card. Restrained radius, no gratuitous shadow. */
export function Card({
  children,
  className,
  as: Tag = "div"
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        "border border-border bg-surface rounded-[var(--radius-lg)] transition-colors",
        className
      )}
    >
      {children}
    </Tag>
  );
}

/** A compact technology/metadata tag. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[var(--radius-sm)] border border-border px-2 py-0.5 text-xs text-muted",
        className
      )}
    >
      {children}
    </span>
  );
}

const statusStyles: Record<string, string> = {
  concept: "border-border text-subtle",
  "in-progress": "border-accent/50 text-accent",
  experimental: "border-accent/50 text-accent",
  completed: "border-border-strong text-ink",
  archived: "border-border text-subtle"
};

/** A development-status pill for projects. */
export function StatusPill({ status }: { status: string }) {
  const label = status.replace("-", " ");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium capitalize",
        statusStyles[status] ?? "border-border text-muted"
      )}
    >
      {label}
    </span>
  );
}
