// What was last installed on a device from this computer (firmware/installed.json), by the app or by tea-pet.
// No electron import.
import { mkdir, readFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { ImageSource } from "../../../shared/firmware/imageSet";
import type { Baseline } from "../../../shared/ipc/content";
import { compareBaseline, currentContent, healContent, stockContent, type BuildContent } from "../engine/baseline";
import { readLastBuild } from "../engine/build";
import { withLock } from "../engine/processLock";
import { writeFileAtomic } from "../engine/sourceFs";
import { contentStore, lockFile, sourceInfo } from "../engine/workspace";
import { host } from "../host";
import type { ImageSetService } from "./imageSetService";
import { imageSets } from "./imageSets";
import { ImageSetError } from "./verifyImageSet";

export interface InstallRecord {
  source: ImageSource;
  id: string;                       // of the image set
  version: string;
  installedAt: number;              // milliseconds
  content: BuildContent;
}

const recordFile = (): string => join(host().userData, "firmware", "installed.json");

export async function readInstallRecord(): Promise<InstallRecord | null> {
  try {
    const o = JSON.parse(await readFile(recordFile(), "utf8")) as Partial<InstallRecord>;
    const content = healContent(o.content);
    const { source, id, version, installedAt } = o;
    if ((source !== "stock" && source !== "local") || typeof id !== "string" || typeof version !== "string"
      || typeof installedAt !== "number" || !content) return null;
    return { source, id, version, installedAt, content };
  } catch {
    return null;
  }
}

const locked = (work: () => Promise<unknown>): Promise<unknown> =>
  withLock(lockFile("firmware"), work, { waitMs: 30_000, what: "saving firmware" });

/** Call when an install is about to change the device: from then on the record no longer describes it. */
export async function forgetInstall(): Promise<void> {
  await locked(() => rm(recordFile(), { force: true }));
  host().emit("content:baseline-changed");
}

/**
 * Call after a successful install. Only the source and the id come from the caller, and they must name the set
 * saved here; the version and the content are read from our own files. A local build with no saved content (made
 * by an older version) removes the record, as what is on the device is then not known.
 */
export async function recordInstall(
  source: ImageSource, id: string, images: Pick<ImageSetService, "imageSet"> = imageSets(),
): Promise<void> {
  await locked(async () => {
    const set = await images.imageSet(source);
    if (!set || set.id !== id) throw new ImageSetError("That firmware has been replaced or removed. Choose it again.");
    let content: BuildContent | null;
    if (source === "stock") content = await stockContent(contentStore(), await sourceInfo());
    else {
      const last = await readLastBuild();
      content = last?.image === id ? last.content ?? null : null;
    }
    const file = recordFile();
    if (!content) return rm(file, { force: true });
    await mkdir(dirname(file), { recursive: true });
    const record: InstallRecord = { source, id, version: set.version, installedAt: Date.now(), content };
    await writeFileAtomic(file, JSON.stringify(record));
  });
  host().emit("content:baseline-changed");
}

/**
 * A release is kept with the bundled source's content, which is its content only when the versions are equal.
 * A local build's content was captured from the build itself.
 */
const contentKnown = (r: InstallRecord): boolean => r.source === "local" || r.version === r.content.source.version;

export async function readBaseline(): Promise<Baseline> {
  const source = await sourceInfo();
  const record = await readInstallRecord();
  const now = await currentContent(contentStore(), source);
  // The stock content is only read when it is the baseline.
  const installed = record && { ...record, contentKnown: contentKnown(record) };
  return compareBaseline(installed, record?.content ?? await stockContent(contentStore(), source), now);
}
