// Makes the Electron user-data profile for the screenshot harness and the e2e tests
// (CLAUDE.md, "Verifying without a person"): a fresh folder, so the app starts with its default settings.
//   seedProfile(dir) (CLI: node scripts/capture-seed.mjs <dir>)
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

export function seedProfile(dirPath) {
  mkdirSync(resolve(dirPath), { recursive: true });
}
