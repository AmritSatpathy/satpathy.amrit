"use client";

import { useRole } from "./role-provider";
import { roles } from "@/content/roles";
import type { RoleId } from "@/content/types";
import { cn } from "@/lib/cn";

const order: RoleId[] = ["general", "mle", "research", "scientist"];

/**
 * A segmented control for choosing the portfolio "lens". Keyboard-accessible
 * via native radio semantics; the selected role drives emphasis site-wide.
 */
export function RoleSelector({ className }: { className?: string }) {
  const { role, setRole } = useRole();
  return (
    <fieldset
      className={cn(
        "grid w-full grid-cols-2 gap-1.5 rounded-[var(--radius-md)] border border-border/70 bg-surface/50 p-1.5 backdrop-blur-sm",
        className
      )}
    >
      <legend className="sr-only">View portfolio as</legend>
      {order.map((id) => {
        const active = role === id;
        return (
          <label
            key={id}
            className={cn(
              "flex min-w-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-center text-[11px] font-medium leading-none transition-colors",
              active
                ? "bg-accent/90 text-accent-ink"
                : "text-muted hover:bg-surface/60 hover:text-ink"
            )}
          >
            <input
              type="radio"
              name="role"
              value={id}
              checked={active}
              onChange={() => setRole(id)}
              className="sr-only"
            />
            {roles[id].shortLabel}
          </label>
        );
      })}
    </fieldset>
  );
}
