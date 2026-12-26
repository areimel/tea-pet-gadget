import { readFileSync } from "node:fs";
import { build, context } from "esbuild";
import { projectDefine } from "./lib/projectConfig.mjs";
import { bundleSource } from "./bundle-source.mjs";

// Before main.js exists, so dev never starts the app without its firmware source.
bundleSource();

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const options = {
  // cli is the `tea-pet` command line. It runs in Node mode, where require("electron") fails (tests/cli/boundary).
  entryPoints: { main: "electron/main.ts", preload: "electron/preload.ts", cli: "cli/main.ts" },
  outdir: "dist-electron",
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron", "serialport", "@serialport/*", "@napi-rs/canvas"],
  sourcemap: true,
  define: { ...projectDefine(), __APP_VERSION__: JSON.stringify(version) },
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
