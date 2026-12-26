// Which install stages are done. A marker is written only after its stage succeeded and records a key of
// the pins it was built from, so a changed pin makes the stage (and those built on it) due again.
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ToolchainLevel, ToolchainStep } from "../../../shared/ipc/toolchain";
import type { ToolchainTarget } from "./toolchainState";

export const STEPS: Record<ToolchainTarget, readonly ToolchainStep[]> = {
  basic: ["python", "packages"],
  full: ["python", "packages", "platformio", "firmware-tools"],
};

export interface PinSources {
  python: string;    // the archive's sha256
  basicLock: string; // the lock files' text
  fullLock: string;
  firmware: string;  // whatever names the firmware's build tools (platformio.ini's text), or ""
}
export type StageKeys = Record<ToolchainStep, string>;

const hash = (...parts: string[]): string => createHash("sha256").update(parts.join("\0")).digest("hex");

export function stageKeys(s: PinSources): StageKeys {
  const platformio = hash(s.python, s.fullLock);
  return {
    python: hash(s.python),
    packages: hash(s.python, s.basicLock),
    platformio,
    "firmware-tools": hash(platformio, s.firmware),
  };
}

export function levelFrom(done: ReadonlySet<ToolchainStep>): ToolchainLevel {
  const has = (t: ToolchainTarget): boolean => STEPS[t].every((step) => done.has(step));
  return has("full") ? "full" : has("basic") ? "basic" : "none";
}

const file = (dir: string, step: ToolchainStep): string => join(dir, `${step}.json`);

export async function readDone(dir: string, keys: StageKeys): Promise<Set<ToolchainStep>> {
  const done = new Set<ToolchainStep>();
  for (const step of STEPS.full) {
    try {
      const marker = JSON.parse(await readFile(file(dir, step), "utf8")) as { key?: unknown } | null;
      if (marker?.key === keys[step]) done.add(step);
    } catch { /* missing or unreadable: not done */ }
  }
  return done;
}

export async function writeMarker(dir: string, step: ToolchainStep, keys: StageKeys): Promise<void> {
  await mkdir(dir, { recursive: true });
  const tmp = `${file(dir, step)}.tmp`;
  await writeFile(tmp, JSON.stringify({ key: keys[step] }));
  await rename(tmp, file(dir, step));
}

export async function removeMarkers(dir: string, steps: readonly ToolchainStep[]): Promise<void> {
  for (const step of steps) await rm(file(dir, step), { force: true });
}
