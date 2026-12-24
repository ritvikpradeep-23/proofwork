import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// `npm run test:live`: the checks against the real Claude API. Reads ANTHROPIC_API_KEY from the
// shell, or from .env / .env.local like `next dev` does. Tests run one at a time, with room for
// Claude's slower answers.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/live/**/*.live.test.ts"],
    env: loadEnv("", process.cwd(), "ANTHROPIC_"),
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 30_000,
  },
});
