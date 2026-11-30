import { profile, social } from "@/content";

/** Site footer with verified social links. */
export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="font-mono text-sm font-semibold">{profile.name}</p>
          <p className="mt-2 max-w-xs text-sm text-muted">{profile.tagline}</p>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-subtle">
            Connect
          </p>
          <ul className="space-y-2 text-sm">
            {social.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  className="text-muted hover:text-ink"
                  {...(s.href.startsWith("http")
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="container-page pb-8">
        <p className="text-xs text-subtle">
          © {year} {profile.name}. Built with Next.js.
        </p>
      </div>
    </footer>
  );
}
