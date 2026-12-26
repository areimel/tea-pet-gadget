// What the build commands read and keep in <data>/build: the last build's summary, its firmware and its log.
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { host } from "../../../electron/features/host";

const logFile = (): string => join(host().userData, "build", "last-log.txt");

export async function lastBuild(): Promise<{ version: string; builtAt: string } | null> {
  const { healLastBuild } = await import("../../../electron/features/engine/buildService");
  try {
    const last = healLastBuild(JSON.parse(await readFile(join(host().userData, "build", "last.json"), "utf8")));
    return last && { version: last.version, builtAt: new Date(last.time).toISOString() };
  } catch {
    return null;
  }
}

/** The firmware of the last local build and the folder that holds its parts. */
export async function localImage(): Promise<{ id: string; version: string; path: string } | null> {
  const { imageSets } = await import("../../../electron/features/flash/imageSets");
  const set = await imageSets().imageSet("local");
  return set && { id: set.id, version: set.version, path: join(host().userData, "firmware", "local", set.id) };
}

/** The engine keeps a log only while it runs, so a command's build writes it down for `build log`. */
export async function saveLog(lines: readonly string[]): Promise<void> {
  const { writeFileAtomic } = await import("../../../electron/features/engine/sourceFs");
  await writeFileAtomic(logFile(), lines.map((l) => `${l}\n`).join(""));
}

export async function savedLog(): Promise<{ lines: string[]; savedAt: string } | null> {
  try {
    const text = await readFile(logFile(), "utf8");
    return { lines: text.split("\n").slice(0, -1), savedAt: (await stat(logFile())).mtime.toISOString() };
  } catch {
    return null;
  }
}
