import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    // Lib tests (api, env) run in Node and finish in ~50ms. Component tests need jsdom.
    environment: "jsdom",
    environmentMatchGlobs: [
      ["src/lib/**", "node"],
    ],
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // Run test files in parallel (default). Single-thread per file to avoid flakiness.
    pool: "threads",
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.ts", "src/**/*.tsx"],
      exclude: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/main.tsx", "src/vite-env.d.ts", "src/test/**"],
      thresholds: {
        statements: 80,
        branches: 55,
        functions: 60,
        lines: 80,
      },
    },
  },
});
