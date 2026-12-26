// The one check every image set passes, stock or local, when cached and on every read. Pure: the bytes come from `read`.
import { checkImageSet } from "../../../shared/firmware/checkImageSet";
import { matchesPart } from "../../../shared/firmware/hash";
import type { PartName } from "../../../shared/firmware/imageSet";
import { parseIndex, type ParsedSet, type PartFile } from "../../../shared/firmware/parseIndex";

export const MAX_INDEX_BYTES = 256 * 1024;
export const MAX_PART_BYTES = 16 * 1024 * 1024;   // our own memory cap, far above any part we build

/** A failure whose message is a plain sentence, safe to show. */
export class ImageSetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageSetError";
  }
}

export interface DescribedSet { set: ParsedSet; files: PartFile[] }
export interface VerifiedSet { set: ParsedSet; data: Map<PartName, Uint8Array> }
export type ReadPart = (file: PartFile) => Promise<Uint8Array>;

export function describeIndex(index: Uint8Array, boardId: string): DescribedSet {
  if (index.length > MAX_INDEX_BYTES) throw new ImageSetError("The firmware description is too large.");
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(index));
  } catch {
    throw new ImageSetError("The firmware description is not readable.");
  }
  const parsed = parseIndex(value, boardId);
  if (!parsed.ok) throw new ImageSetError(parsed.error.message);
  if (parsed.set.parts.some((p) => p.size > MAX_PART_BYTES)) throw new ImageSetError("A firmware file is impossibly large.");
  return { set: parsed.set, files: parsed.files };
}

/** Reads each part, checks size and sha256, then that the set is safe to write. */
export async function verifyParts({ set, files }: DescribedSet, read: ReadPart): Promise<VerifiedSet> {
  const data = new Map<PartName, Uint8Array>();
  for (const file of files) {
    const part = set.parts.find((p) => p.name === file.name);
    const bytes = await read(file).catch((e: unknown) => {
      if ((e as NodeJS.ErrnoException)?.code === "ENOENT") throw new ImageSetError(`${file.name} is missing from the firmware.`);
      throw e;
    });
    if (!part || !(await matchesPart(part, bytes))) throw new ImageSetError(`${file.name} is damaged or incomplete.`);
    data.set(file.name, bytes);
  }
  const offsetOf = (name: PartName): number => set.parts.find((p) => p.name === name)?.offset ?? -1;
  // Where this chip wants its bootloader, and which chip it is, are only known once one is connected: the page
  // checks those. Here they are taken from the set itself, so the rest (layout, settings area, overlaps) is checked.
  const problems = checkImageSet(set, data.get("partitions.bin") ?? new Uint8Array(), {
    bootloaderOffset: offsetOf("bootloader.bin"), imageChipId: 0, partitionsOffset: offsetOf("partitions.bin"),
  });
  if (problems.length > 0) throw new ImageSetError(`This firmware is not safe to install. ${problems.map((p) => p.message).join(" ")}`);
  return { set, data };
}
