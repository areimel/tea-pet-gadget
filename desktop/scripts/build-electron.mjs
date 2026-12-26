import { build, context } from "esbuild";
import { projectDefine } from "./lib/projectConfig.mjs";
import { bundleSource } from "./bundle-source.mjs";

// Before main.js exists, so dev never starts the app without its firmware source.
bundleSource();

const options = {
  entryPoints: { main: "electron/main.ts", preload: "electron/preload.ts" },
  outdir: "dist-electron",
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
  sourcemap: true,
  define: projectDefine(),
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
