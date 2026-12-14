import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { profile } from "@/content";
import { ThemeScript } from "@/components/theme/theme-script";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap"
});

const SITE_URL = "https://satpathy-amrit.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${profile.name} — ${profile.tagline}`,
    template: `%s — ${profile.name}`
  },
  description: profile.intro,
  keywords: [
    "Amrit Satpathy",
    "AI engineer",
    "machine learning engineer",
    "generative AI",
    "RAG",
    "agentic AI",
    "LLM inference",
    "distributed systems",
    "former Amazon SDE"
  ],
  authors: [{ name: profile.name }],
  creator: profile.name,
  openGraph: {
    type: "website",
    url: SITE_URL,
    title: `${profile.name} — ${profile.tagline}`,
    description: profile.intro,
    siteName: profile.name
  },
  twitter: {
    card: "summary_large_image",
    title: `${profile.name} — ${profile.tagline}`,
    description: profile.intro
  },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${mono.variable}`}
    >
      <head>
        <ThemeScript />
      </head>
      {/* suppressHydrationWarning: browser extensions (e.g. VS Code's
          `vsc-initialized`, Grammarly) stamp attributes on <body> before React
          hydrates, which would otherwise be flagged as a mismatch. */}
      <body suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Person",
              name: profile.name,
              jobTitle: profile.headline,
              description: profile.intro,
              url: SITE_URL,
              email: profile.email,
              sameAs: profile.social
                .filter((s) => s.href.startsWith("http"))
                .map((s) => s.href)
            })
          }}
        />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>
          <Navbar />
          <main id="main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
