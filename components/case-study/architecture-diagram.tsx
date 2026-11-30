import type { ArchitectureDiagram } from "@/content/types";

/**
 * A simple, responsive architecture diagram. Nodes are laid out in columns by
 * `group` (in first-seen order); edges are drawn beneath with optional labels.
 * Deliberately static and generalized — no confidential internals. Falls back
 * to a readable list for assistive tech via the accessible description.
 */
export function ArchitectureDiagramView({ diagram }: { diagram: ArchitectureDiagram }) {
  const groups: string[] = [];
  for (const n of diagram.nodes) {
    const g = n.group ?? "default";
    if (!groups.includes(g)) groups.push(g);
  }

  const colW = 220;
  const rowH = 96;
  const padX = 20;
  const padY = 20;
  const width = groups.length * colW;

  const positioned = diagram.nodes.map((n) => {
    const g = n.group ?? "default";
    const col = groups.indexOf(g);
    const inCol = diagram.nodes.filter((m) => (m.group ?? "default") === g);
    const row = inCol.indexOf(n);
    return {
      ...n,
      x: col * colW + padX,
      y: row * rowH + padY,
      w: colW - padX * 2,
      h: 68
    };
  });

  const byId = new Map(positioned.map((p) => [p.id, p]));
  const maxRows = Math.max(
    ...groups.map(
      (g) => diagram.nodes.filter((m) => (m.group ?? "default") === g).length
    )
  );
  const height = maxRows * rowH + padY;

  return (
    <figure className="my-6">
      {diagram.title && (
        <figcaption className="mb-3 text-sm font-medium text-subtle">
          {diagram.title}
        </figcaption>
      )}
      <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-surface p-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[520px]"
          role="img"
          aria-label={accessibleDescription(diagram)}
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="var(--subtle)" />
            </marker>
          </defs>

          {diagram.edges.map((e, i) => {
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b) return null;
            const x1 = a.x + a.w;
            const y1 = a.y + a.h / 2;
            const x2 = b.x;
            const y2 = b.y + b.h / 2;
            const midX = (x1 + x2) / 2;
            return (
              <g key={`${e.from}-${e.to}-${i}`}>
                <path
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="var(--subtle)"
                  strokeWidth="1.25"
                  markerEnd="url(#arrow)"
                />
                {e.label && (
                  <text
                    x={midX}
                    y={(y1 + y2) / 2 - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--subtle)"
                  >
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}

          {positioned.map((n) => (
            <g key={n.id}>
              <rect
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx="6"
                fill="var(--surface-2)"
                stroke="var(--border-strong)"
              />
              <text
                x={n.x + 12}
                y={n.y + 24}
                fontSize="12"
                fontWeight="600"
                fill="var(--ink)"
              >
                {n.label}
              </text>
              {n.responsibility && (
                <text x={n.x + 12} y={n.y + 44} fontSize="10" fill="var(--muted)">
                  {truncate(n.responsibility, 34)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </figure>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function accessibleDescription(d: ArchitectureDiagram): string {
  const nodes = d.nodes.map((n) => n.label).join(", ");
  const flows = d.edges
    .map((e) => {
      const from = d.nodes.find((n) => n.id === e.from)?.label ?? e.from;
      const to = d.nodes.find((n) => n.id === e.to)?.label ?? e.to;
      return `${from} to ${to}${e.label ? ` (${e.label})` : ""}`;
    })
    .join("; ");
  return `Architecture diagram. Components: ${nodes}. Data flow: ${flows}.`;
}
