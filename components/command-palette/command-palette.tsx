"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useRouter } from "next/navigation";
import { buildSearchIndex, searchItems, type SearchItem } from "@/lib/search-index";
import { cn } from "@/lib/cn";

/**
 * Global command palette (Ctrl/Cmd+K). Searches pages, projects, case studies,
 * articles, research notes, skills, and actions from the static search index.
 * Fully keyboard-navigable; implemented as an accessible modal dialog.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const index = useMemo(() => buildSearchIndex(), []);
  const results = useMemo(() => searchItems(index, query), [index, query]);

  // Global open shortcut + "/" quick-open when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-palette", onOpen);
    };
  }, []);

  // Focus the input and reset state when opened.
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // Keep the active item in view.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = useCallback(
    (item: SearchItem) => {
      setOpen(false);
      if (item.external || item.href.startsWith("http")) {
        window.open(item.href, "_blank", "noopener,noreferrer");
      } else {
        router.push(item.href);
      }
    },
    [router]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[active];
      if (item) go(item);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <button
        aria-label="Close command palette"
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      <div className="relative w-full max-w-xl overflow-hidden rounded-[var(--radius-lg)] border border-border-strong bg-surface shadow-2xl">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search pages, projects, writing, skills…"
          aria-label="Search"
          aria-controls="cmdk-list"
          className="w-full border-b border-border bg-transparent px-4 py-3.5 text-sm text-ink placeholder:text-subtle focus:outline-none"
        />
        <ul id="cmdk-list" ref={listRef} className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-subtle">No results</li>
          )}
          {results.map((item, i) => (
            <li key={item.id} role="option" aria-selected={i === active} data-idx={i}>
              <button
                onClick={() => go(item)}
                onMouseMove={() => setActive(i)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 text-left",
                  i === active ? "bg-accent/10" : "hover:bg-surface-2"
                )}
              >
                <span className="truncate text-sm text-ink">{item.title}</span>
                <span className="shrink-0 text-xs text-subtle">
                  {item.subtitle ?? item.kind}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-[11px] text-subtle">
          <span><kbd className="font-mono">↑↓</kbd> navigate</span>
          <span><kbd className="font-mono">↵</kbd> open</span>
          <span><kbd className="font-mono">esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
