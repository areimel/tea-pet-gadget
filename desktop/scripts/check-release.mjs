// Fails a release build when the renderer bundle still holds the dev-only styleguide, or when the `tea-pet`
// command line is missing, asks for Electron, or does not run on the Electron binary in Node mode.
//   node scripts/check-release.mjs   (run by `pnpm build:release` after the build)
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "dist-renderer");
// Markers only the styleguide's own code and styles carry. A bare "styleguide" would also match prose, such as a
// changelog line, because CHANGELOG.md is bundled into the page as text.
const NEEDLES = ["StyleguideApp", "styleguide-sheet", "styleguide-frame", "styleguide-rail", "app-root styleguide"];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

let bad = 0;
for (const file of walk(root)) {
  if (/styleguide/i.test(file.slice(root.length))) {
    console.error(`check-release: ${file} is a styleguide file`);
    bad++;
  }
  if (/\.(woff2?|ttf|otf|png|ico|jpe?g|webp)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const needle of NEEDLES) {
    if (text.includes(needle)) {
      console.error(`check-release: ${file} contains "${needle}"`);
      bad++;
    }
  }
}
// Node mode has no "electron" module, and it stops working if the RunAsNode fuse is turned off: the second
// is only seen by running the binary that ships.
function checkCli(cli) {
  if (!existsSync(cli)) return `${cli} is missing`;
  if (/\brequire\(\s*["']electron(\/[^"']*)?["']\s*\)/.test(readFileSync(cli, "utf8"))) return `${cli} requires "electron"`;
  const electron = createRequire(import.meta.url)("electron"); // in Node, the path of the binary
  const data = mkdtempSync(join(tmpdir(), "tea-pet-release-"));
  const run = spawnSync(electron, [cli, "version", "--json", "--data-dir", data], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    encoding: "utf8",
    timeout: 30_000,
  });
  rmSync(data, { recursive: true, force: true });
  let envelope;
  try {
    envelope = JSON.parse(run.stdout);
  } catch {
    // reported below
  }
  if (run.status === 0 && envelope?.ok === true && envelope.data?.firmware) return undefined;
  return `the command line did not run in Node mode (is the RunAsNode fuse off?): exit ${run.status ?? run.signal}\n`
    + `${run.error?.message ?? ""}${run.stdout ?? ""}${run.stderr ?? ""}`;
}

const cliProblem = checkCli(resolve(import.meta.dirname, "..", "dist-electron", "cli.js"));
if (cliProblem) {
  console.error(`check-release: ${cliProblem}`);
  bad++;
}
if (bad > 0) process.exit(1);
console.log("check-release: OK (no styleguide code in dist-renderer; the command line runs in Node mode)");
