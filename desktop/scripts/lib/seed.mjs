// Seeds an Electron user-data profile for the screenshot harness and the e2e tests
// (CLAUDE.md, "Verifying without a person").
//   seedProfile(dir, { light, empty }) (CLI: node scripts/capture-seed.mjs <dir> [--light])
// With `light` writes a settings.json that sets mode light; otherwise (and with `empty`) a fresh profile.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export function seedProfile(dirPath, { light = false, empty = false } = {}) {
  const dir = resolve(dirPath);
  mkdirSync(dir, { recursive: true });
  if (light && !empty) writeFileSync(join(dir, "settings.json"), JSON.stringify({ version: 1, values: { mode: "light" } }) + "\n");
}
