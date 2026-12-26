// Writes resources/source/: the firmware source a build needs, from files git tracks only, plus source.json and
// contract.json. The packaged app ships that folder; development reads it in place.
// The bundle is the firmware/ folder without that prefix, plus ROOT_FILES. Users' saved edits mirror its paths,
// so the layout is a compatibility contract with released apps (tests/fixtures/bundle-files.txt).
//   node scripts/bundle-source.mjs   (also run by build-electron.mjs, so by dev, build and dist)
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { firmwareDir, repoDir } from "./lib/repoPaths.mjs";

const desktop = resolve(import.meta.dirname, "..");

/** Shipped from the repository root; everything else comes from firmware/. */
const ROOT_FILES = ["CREDITS.md", "LICENSE"];

// What `pio run -e stopwatch` and scripts/package_firmware.py read. These are paths in the bundle (in the repo:
// `pio run -d firmware` and firmware/scripts/package_firmware.py). An entry ending in "/" is a whole folder.
export const ALLOWED = [
  "platformio.ini", "config.yaml", "teas.yaml", "title-sequence.yaml", "requirements.txt", ...ROOT_FILES,
  "title/", "boards/", "pets/", "ui/", "scripts/", "src/", "lib/",
];
const SKIPPED = ["scripts/tests/"];

export const isAllowed = (path) =>
  ALLOWED.some((a) => (a.endsWith("/") ? path.startsWith(a) : path === a)) && !SKIPPED.some((s) => path.startsWith(s));

/** Why a file must never be shipped, or null. */
export function denyReason(path) {
  const parts = path.toLowerCase().split("/");
  const name = parts.at(-1);
  if (name === "secrets.yaml") return "it holds passwords";
  if (name === "platformio_override.ini") return "it is a local override";
  if (parts.slice(0, -1).includes("assets")) return "the art packs must not be redistributed";
  if (name.endsWith(".zip")) return "archives (the art packs) must not be redistributed";
  return null;
}

/** The files to ship, out of what git tracks. Throws if a forbidden one is among the allowed paths. */
export function selectFiles(tracked) {
  const files = tracked.filter(isAllowed);
  const bad = files.flatMap((f) => (denyReason(f) ? [`${f}: ${denyReason(f)}`] : []));
  if (bad.length > 0) throw new Error(`Refusing to bundle:\n  ${bad.join("\n  ")}`);
  const missing = ALLOWED.filter((a) => !files.some((f) => (a.endsWith("/") ? f.startsWith(a) : f === a)));
  if (missing.length > 0) throw new Error(`Not tracked by git, so missing from the bundle: ${missing.join(", ")}`);
  return files;
}

const git = (args, cwd = repoDir) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });

/** What git tracks that may be shipped, as paths in the bundle. Run inside firmware/, git leaves its name off. */
export function trackedFiles() {
  const list = (cwd, paths) => git(["ls-files", "-z", "--", ...paths], cwd).split("\0").filter(Boolean);
  const firmware = list(firmwareDir, ["."]).filter((f) => !ROOT_FILES.includes(f));
  return [...firmware, ...list(repoDir, ROOT_FILES)];
}

const sourcePath = (file) => join(ROOT_FILES.includes(file) ? repoDir : firmwareDir, file);

function python() {
  const venv = join(repoDir, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  return existsSync(venv) ? venv : "python3";
}

export function bundleSource(out = join(desktop, "resources", "source")) {
  const files = selectFiles(trackedFiles());
  const stage = `${out}.new`;
  rmSync(stage, { recursive: true, force: true });
  for (const file of files) {
    const from = sourcePath(file);
    if (!lstatSync(from).isFile()) throw new Error(`Refusing to bundle ${file}: not a regular file`);
    mkdirSync(dirname(join(stage, file)), { recursive: true });
    copyFileSync(from, join(stage, file));
  }
  const info = {
    version: git(["describe", "--tags", "--match", "v[0-9]*", "--always"]).trim(),
    commit: git(["rev-parse", "HEAD"]).trim(),
  };
  writeFileSync(join(stage, "source.json"), `${JSON.stringify(info, null, 2)}\n`);
  // The bundled copy of the script, so the contract describes exactly the bundled source.
  const contract = execFileSync(python(), [join(stage, "scripts", "print_contract.py")], { encoding: "utf8" });
  JSON.parse(contract);
  writeFileSync(join(stage, "contract.json"), contract);
  rmSync(out, { recursive: true, force: true });
  renameSync(stage, out);
  return { files: files.length, ...info };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = bundleSource();
  console.log(`Bundled ${r.files} firmware source files (${r.version})`);
}
