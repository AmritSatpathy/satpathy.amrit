"use client";

import { focusAreasForRole } from "@/content";
import { useRole } from "@/components/role/role-provider";
import { Section, Card } from "@/components/ui/primitives";

/** Current technical focus areas, ordered per the selected role. */
export function FocusAreas() {
  const { role } = useRole();
  const areas = focusAreasForRole(role);
  return (
    <div className="container-page">
      <Section eyebrow="Current interests" title="Where I focus">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((a) => (
            <Card key={a.id} className="p-5">
              <h3 className="text-base font-semibold text-ink">{a.label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{a.blurb}</p>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}
