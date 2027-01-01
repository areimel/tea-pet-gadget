// Seeds an Electron user-data profile for the screenshot harness (CLAUDE.md, "Verifying without a person").
//   node scripts/capture-seed.mjs <dir>
import { resolve } from "node:path";
import { seedProfile } from "./lib/seed.mjs";

const dirArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!dirArg) {
  console.error("usage: node scripts/capture-seed.mjs <dir>");
  process.exit(2);
}
const dir = resolve(dirArg);
seedProfile(dir);
console.log(`profile: ${dir}`);
