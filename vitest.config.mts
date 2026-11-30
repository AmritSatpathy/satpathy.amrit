import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    // jsdom for everything: the pure engine/RNG tests don't need the DOM but
    // run fine under jsdom; the component test (role selector) requires it.
    environment: "jsdom",
    setupFiles: ["tests/setup.ts"]
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url))
    }
  }
});
