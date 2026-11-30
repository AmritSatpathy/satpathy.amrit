"use client";

import { Suspense, type ReactNode } from "react";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { RoleProvider } from "@/components/role/role-provider";
import { CommandPalette } from "@/components/command-palette/command-palette";

/**
 * Client provider tree. RoleProvider reads the URL via useSearchParams, which
 * Next requires to sit under a Suspense boundary. The command palette lives
 * here so its Ctrl/Cmd+K shortcut is available on every page.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <Suspense fallback={null}>
        <RoleProvider>{children}</RoleProvider>
      </Suspense>
      <CommandPalette />
    </ThemeProvider>
  );
}
