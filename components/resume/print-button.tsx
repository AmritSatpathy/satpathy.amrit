"use client";

import { Button } from "@/components/ui/button";

/** Triggers the browser print dialog for the printer-friendly resume. */
export function PrintButton() {
  return (
    <Button variant="secondary" size="sm" onClick={() => window.print()}>
      Print
    </Button>
  );
}
