"use client";

import { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";

/**
 * Icon-only button that toggles light/dark.
 *
 * The icon depends on the resolved theme, which is only known on the client
 * (it comes from localStorage / system preference applied by ThemeScript). To
 * avoid a hydration mismatch, we render a stable neutral icon until mounted,
 * then swap to the real sun/moon icon. The button is fully functional either
 * way; only the glyph defers by one paint.
 */
export function ThemeToggle() {
  const { resolved, cycle } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const next = resolved === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={mounted ? `Switch to ${next} theme` : "Toggle theme"}
      title={mounted ? `Switch to ${next} theme` : "Toggle theme"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-border text-muted transition-colors hover:border-accent hover:text-accent"
    >
      {!mounted ? <ThemeIconPlaceholder /> : resolved === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/** Neutral placeholder rendered on the server and first client paint. */
function ThemeIconPlaceholder() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="5" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4m0-14.2l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}
