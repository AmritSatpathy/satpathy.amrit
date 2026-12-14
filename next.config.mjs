import createMDX from "@next/mdx";

/**
 * MDX config for Next 16 + Turbopack.
 *
 * Turbopack requires MDX plugin options to be serializable, so plugins are
 * referenced by package name (strings) rather than imported function values.
 * Options must be plain JSON-serializable objects.
 */
const prettyCodeOptions = {
  theme: { dark: "github-dark-dimmed", light: "github-light" },
  keepBackground: false
};

/**
 * Static project showcases live in public/projects/<slug>/ and are served as
 * standalone static sites. Each clean route is rewritten to that showcase's
 * index.html; nested assets (js/css/json/bin/svg) resolve directly from
 * public/ by their real paths, and a <base href> injected into each index.html
 * keeps relative asset paths correct regardless of trailing slash.
 *
 * These slugs are distinct from the content-driven project slugs, so there is
 * no collision with the app/projects/[slug] route. Rewrites run in
 * `beforeFiles` so they take precedence over that dynamic route.
 */
const SHOWCASE_SLUGS = [
  "kv-router",
  "recommender",
  "transformer-engine",
  "causal-ml",
  "agentic-rag"
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  async rewrites() {
    const showcaseRewrites = SHOWCASE_SLUGS.flatMap((slug) => [
      // Clean URL (with or without trailing slash) -> the showcase entry point.
      {
        source: `/projects/${slug}`,
        destination: `/projects/${slug}/index.html`
      },
      {
        source: `/projects/${slug}/`,
        destination: `/projects/${slug}/index.html`
      }
    ]);
    return {
      // beforeFiles: evaluated before filesystem routes and the [slug] page,
      // so showcase routes win. Asset subpaths are NOT rewritten — they fall
      // through to the real files in public/.
      beforeFiles: showcaseRewrites
    };
  }
};

const withMDX = createMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [["remark-gfm", {}], ["remark-math", {}]],
    rehypePlugins: [
      ["rehype-slug", {}],
      ["rehype-katex", { strict: false }],
      ["rehype-pretty-code", prettyCodeOptions]
    ]
  }
});

export default withMDX(nextConfig);
