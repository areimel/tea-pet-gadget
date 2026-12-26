// What the build commands read and keep in <data>/build: the last build's summary, its firmware and its log.
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const build = () => import("../../../electron/features/engine/build");

const logFile = async (): Promise<string> => join((await build()).buildDir(), "last-log.txt");

export async function lastBuild(): Promise<{ version: string; builtAt: string } | null> {
  const last = await (await build()).readLastBuild();
  return last && { version: last.version, builtAt: new Date(last.time).toISOString() };
}

/** The firmware of the last local build and the folder that holds its parts. */
export async function localImage(): Promise<{ id: string; version: string; path: string } | null> {
  const { imageSetFolder, imageSets } = await import("../../../electron/features/flash/imageSets");
  const set = await imageSets().imageSet("local");
  return set && { id: set.id, version: set.version, path: imageSetFolder("local", set.id) };
}

/** The engine keeps a log only while it runs, so a command's build writes it down for `build log`. */
export async function saveLog(lines: readonly string[]): Promise<void> {
  const { writeFileAtomic } = await import("../../../electron/features/engine/sourceFs");
  await writeFileAtomic(await logFile(), lines.map((l) => `${l}\n`).join(""));
}

export async function savedLog(): Promise<{ lines: string[]; savedAt: string } | null> {
  try {
    const file = await logFile();
    const text = await readFile(file, "utf8");
    return { lines: text.split("\n").slice(0, -1), savedAt: (await stat(file)).mtime.toISOString() };
  } catch {
    return null;
  }
}
