"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DEFAULT_ROLE, normalizeRole } from "@/content/roles";
import type { RoleId } from "@/content/types";

interface RoleContextValue {
  role: RoleId;
  setRole: (r: RoleId) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);
const STORAGE_KEY = "role";

/**
 * Role state with three-way sync:
 *  - URL (?role=mle) is the shareable source of truth on first load.
 *  - localStorage persists the choice across navigations/visits.
 *  - Default is the general overview; visitors are never forced to choose.
 *
 * User selection is the source of truth after mount. We read the URL/storage
 * exactly once on mount (not on every URL change) to avoid a feedback loop:
 * setRole writes the URL, which would otherwise re-trigger a URL-reading effect
 * and fight the user's click. A `mounted` gate keeps SSR and the first client
 * paint on the default role so hydration stays clean.
 */
export function RoleProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [role, setRoleState] = useState<RoleId>(DEFAULT_ROLE);
  const [mounted, setMounted] = useState(false);
  const didInit = useRef(false);

  // Initialize once on mount: URL wins, else stored, else default.
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    setMounted(true);

    const urlRole = searchParams.get("role");
    if (urlRole) {
      const r = normalizeRole(urlRole);
      setRoleState(r);
      localStorage.setItem(STORAGE_KEY, r);
      return;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const r = normalizeRole(stored);
      setRoleState(r);
      // Reflect the restored role in the URL so it stays shareable.
      if (r !== DEFAULT_ROLE) {
        const params = new URLSearchParams(Array.from(searchParams.entries()));
        params.set("role", r);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
    }
    // Intentionally run once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setRole = useCallback(
    (r: RoleId) => {
      setRoleState(r);
      try {
        localStorage.setItem(STORAGE_KEY, r);
      } catch {
        /* storage unavailable (private mode) — state still updates */
      }
      const params = new URLSearchParams(Array.from(searchParams.entries()));
      if (r === DEFAULT_ROLE) params.delete("role");
      else params.set("role", r);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  return (
    <RoleContext.Provider value={{ role: mounted ? role : DEFAULT_ROLE, setRole }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used within RoleProvider");
  return ctx;
}
