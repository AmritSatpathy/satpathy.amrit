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

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ["ts", "tsx", "md", "mdx"]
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
