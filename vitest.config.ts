import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@ccg/graph-core": path.resolve(__dirname, "packages/graph-core/src/index.ts"),
      "@ccg/graph-extract": path.resolve(
        __dirname,
        "packages/graph-extract/src/index.ts",
      ),
    },
  },
  test: {
    include: [
      "packages/**/*.test.ts",
      "apps/demo/**/*.test.ts",
      "benchmarks/**/*.test.ts",
    ],
    environment: "node",
  },
});
