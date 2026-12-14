"use client";

import { Suspense, type ReactNode } from "react";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { RoleProvider } from "@/components/role/role-provider";

/**
 * Client provider tree. RoleProvider reads the URL via useSearchParams, which
 * Next requires to sit under a Suspense boundary.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <Suspense fallback={null}>
        <RoleProvider>{children}</RoleProvider>
      </Suspense>
    </ThemeProvider>
  );
}
