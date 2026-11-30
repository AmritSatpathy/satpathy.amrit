import type { MDXComponents } from "mdx/types";

/**
 * Global MDX component mapping. Styles MDX output to match the site's prose
 * without a plugin, keeping markup semantic. Headings get scroll-margin so the
 * in-page table-of-contents anchors land cleanly below the sticky navbar.
 */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h1: (props) => (
      <h1 className="mt-10 scroll-mt-24 text-3xl font-semibold tracking-tight text-ink" {...props} />
    ),
    h2: (props) => (
      <h2 className="mt-10 scroll-mt-24 border-b border-border pb-2 text-2xl font-semibold tracking-tight text-ink" {...props} />
    ),
    h3: (props) => (
      <h3 className="mt-8 scroll-mt-24 text-xl font-semibold text-ink" {...props} />
    ),
    p: (props) => <p className="mt-4 leading-relaxed text-muted" {...props} />,
    ul: (props) => <ul className="mt-4 list-disc space-y-1.5 pl-6 text-muted" {...props} />,
    ol: (props) => <ol className="mt-4 list-decimal space-y-1.5 pl-6 text-muted" {...props} />,
    li: (props) => <li className="leading-relaxed" {...props} />,
    a: (props) => (
      <a className="text-accent underline-offset-4 hover:underline" {...props} />
    ),
    blockquote: (props) => (
      <blockquote className="mt-4 border-l-2 border-accent pl-4 italic text-muted" {...props} />
    ),
    code: (props) => (
      <code className="rounded-[var(--radius-sm)] bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-ink" {...props} />
    ),
    pre: (props) => (
      <pre className="mt-4 overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-surface-2 p-4 text-sm [&_code]:bg-transparent [&_code]:p-0" {...props} />
    ),
    table: (props) => (
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm" {...props} />
      </div>
    ),
    th: (props) => (
      <th className="border border-border bg-surface-2 px-3 py-2 text-left font-semibold text-ink" {...props} />
    ),
    td: (props) => <td className="border border-border px-3 py-2 text-muted" {...props} />,
    hr: () => <hr className="my-8 border-border" />,
    ...components
  };
}
