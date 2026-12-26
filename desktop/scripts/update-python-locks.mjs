// Regenerates resources/python/*.lock.txt from the versions pinned in ../firmware/requirements.txt. Needs `uv` on
// PATH and the network. Run after changing requirements.txt:  node scripts/update-python-locks.mjs
// The locks are universal (every platform's wheels are hashed, with markers), so one file serves all.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { firmwareDir } from "./lib/repoPaths.mjs";

const desktop = resolve(dirname(new URL(import.meta.url).pathname), "..");
const out = join(desktop, "resources", "python");
const pins = JSON.parse(readFileSync(join(out, "pins.json"), "utf8"));
const python = pins.pythonVersion.split(".").slice(0, 2).join(".");

const requirements = readFileSync(join(firmwareDir, "requirements.txt"), "utf8")
  .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
const wanted = {
  basic: requirements.filter((l) => /^(pyyaml|pillow)==/i.test(l)),
  full: requirements,
};

const work = mkdtempSync(join(tmpdir(), "teapet-locks-"));
try {
  for (const [name, lines] of Object.entries(wanted)) {
    const input = join(work, `${name}.in`);
    writeFileSync(input, `${lines.join("\n")}\n`);
    execFileSync("uv", [
      "pip", "compile", input, "--universal", "--python-version", python, "--generate-hashes",
      "--only-binary", ":all:", "--no-annotate", "--upgrade",
      "--custom-compile-command", "node scripts/update-python-locks.mjs",
      "--output-file", join(out, `${name}.lock.txt`),
    ], { stdio: ["ignore", "ignore", "inherit"] });
    console.log(`wrote resources/python/${name}.lock.txt`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
