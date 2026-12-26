// The end-to-end suite of the built command line (pnpm test:cli). Its files end in .e2e.ts so that the main
// config's tests/**/*.test.ts does not pick them up: `pnpm test` needs no build.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ["tests/cli-e2e/**/*.e2e.ts"],
    // One file at a time: start-up times are measured, and each file already starts several processes.
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
