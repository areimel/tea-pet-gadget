// Decides whether an image set is safe to write. An empty result means safe.
// The NVS and overlap guard is check_parts in scripts/firmware_images.py.

import { PART_NAMES, type FlashableImageSet, type ImagePart, type PartName } from "./imageSet";
import { SECTOR_SIZE, flashLayout, parsePartitions, sectorEnd, type FlashLayout, type Partition } from "./partitions";

// ESP application image header (esptool, "firmware image format"; validate_image in
// scripts/firmware_images.py): magic byte 0, chip id as a little-endian u16 at byte 12.
const IMAGE_MAGIC = 0xe9;
const CHIP_ID_AT = 12;

export type ProblemCode =
  | "parts-invalid"
  | "part-empty"
  | "part-unaligned"
  | "overlaps-nvs"
  | "parts-overlap"
  | "partition-bytes-size"
  | "partition-table-unreadable"
  | "partition-table-incomplete"
  | "partition-table-offset"
  | "bootloader-offset"
  | "otadata-offset"
  | "otadata-size"
  | "app-offset"
  | "app-too-large"
  | "image-header"
  | "image-chip"
  | "flash-too-small";

export interface Problem {
  code: ProblemCode;
  message: string;
}

/** What the caller knows about the connected chip and the build layout. */
export interface DeviceExpectations {
  /** esptool-js `chip.BOOTLOADER_FLASH_OFFSET` (BOOTLOADER_OFFSET in scripts/firmware_images.py). */
  bootloaderOffset: number;
  /** esptool-js `chip.IMAGE_CHIP_ID`. */
  imageChipId: number;
  /** Where the bootloader looks for the table: PARTITIONS_OFFSET in scripts/firmware_images.py. */
  partitionsOffset: number;
  /** Detected flash size in bytes; the size check is skipped when unknown. */
  flashSize?: number;
}

/** At least the first 14 bytes of each image; a missing one is not header-checked. */
export type ImageHeads = Partial<Record<"bootloader.bin" | "firmware.bin", Uint8Array>>;

type Add = (code: ProblemCode, message: string) => void;
type Parts = Record<PartName, ImagePart>;

const hex = (n: number): string => `0x${n.toString(16)}`;

function namedParts(list: readonly ImagePart[]): Parts | null {
  const found = PART_NAMES.map((name) => list.find((p) => p.name === name));
  if (list.length !== PART_NAMES.length || found.some((p) => !p)) return null;
  const valid = list.every((p) => Number.isSafeInteger(p.offset) && p.offset >= 0 && Number.isSafeInteger(p.size) && p.size >= 0);
  if (!valid) return null;
  return Object.fromEntries(list.map((p) => [p.name, p])) as Parts;
}

function checkOverlaps(parts: readonly ImagePart[], add: Add): void {
  for (const p of parts) {
    if (p.size <= 0) add("part-empty", `${p.name} is empty.`);
    if (p.offset % SECTOR_SIZE !== 0)
      add("part-unaligned", `${p.name} would be written at ${hex(p.offset)}, which is not the start of a flash block.`);
  }
  const ordered = [...parts].sort((a, b) => a.offset - b.offset);
  ordered.forEach((a, i) => {
    const b = ordered[i + 1];
    if (b && sectorEnd(a.offset + a.size) > b.offset) add("parts-overlap", `${a.name} would write over ${b.name}.`);
  });
}

function checkNvs(parts: readonly ImagePart[], { nvs }: FlashLayout, add: Add): void {
  for (const p of parts) {
    if (p.offset < nvs.offset + nvs.size && sectorEnd(p.offset + p.size) > nvs.offset)
      add("overlaps-nvs", `${p.name} would erase the area where the device keeps your settings and WiFi details.`);
  }
}

function checkLayout(parts: Parts, table: readonly Partition[], expected: DeviceExpectations, add: Add): void {
  let layout: FlashLayout;
  try {
    layout = flashLayout(table);
  } catch {
    add("partition-table-incomplete", "The firmware's storage map is missing the settings, update or program area.");
    return;
  }
  checkNvs(Object.values(parts), layout, add);

  const tableEnd = sectorEnd(parts["partitions.bin"].offset + parts["partitions.bin"].size);
  if (parts["partitions.bin"].offset !== expected.partitionsOffset || table.some((p) => p.offset < tableEnd))
    add("partition-table-offset", "The storage map would be written where the device will not find it, or over an area it describes.");

  const otadata = parts["boot_app0.bin"];
  if (otadata.offset !== layout.otadata.offset)
    add("otadata-offset", "The startup selector would not be written to the area the storage map reserves for it.");
  if (otadata.size !== layout.otadata.size)
    add("otadata-size", "The startup selector is not the size of the area reserved for it.");

  const app = parts["firmware.bin"];
  if (app.offset !== layout.app.offset)
    add("app-offset", "The program would not be written where the device starts it from.");
  if (app.size > layout.app.size) add("app-too-large", "The program is too big for the space the device has for it.");
}

function checkHeads(heads: ImageHeads, chipId: number, add: Add): void {
  for (const name of ["bootloader.bin", "firmware.bin"] as const) {
    const head = heads[name];
    if (!head) continue;
    if (head.length < CHIP_ID_AT + 2 || head[0] !== IMAGE_MAGIC) {
      add("image-header", `${name} is not a program file for this kind of device.`);
      continue;
    }
    const found = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(CHIP_ID_AT, true);
    if (found !== chipId) add("image-chip", `${name} was made for a different chip than the one connected.`);
  }
}

export function checkImageSet(
  set: Pick<FlashableImageSet, "parts">,
  partitionsBin: Uint8Array,
  expected: DeviceExpectations,
  heads: ImageHeads = {},
): Problem[] {
  const problems: Problem[] = [];
  const add: Add = (code, message) => problems.push({ code, message });

  const parts = namedParts(set.parts);
  if (!parts) {
    add("parts-invalid", "The firmware must be exactly four separate files with sensible positions and sizes.");
    return problems;
  }
  checkOverlaps(set.parts, add);
  if (parts["bootloader.bin"].offset !== expected.bootloaderOffset)
    add("bootloader-offset", "The startup program would not be written where this chip looks for it.");
  checkHeads(heads, expected.imageChipId, add);

  if (partitionsBin.length !== parts["partitions.bin"].size)
    add("partition-bytes-size", "The storage map file is not the size the firmware describes.");
  let table: Partition[];
  try {
    table = parsePartitions(partitionsBin);
  } catch {
    add("partition-table-unreadable", "The firmware's storage map is damaged and cannot be read.");
    return problems;
  }
  checkLayout(parts, table, expected, add);

  const flashEnd = Math.max(...table.map((p) => p.offset + p.size), ...set.parts.map((p) => sectorEnd(p.offset + p.size)));
  if (expected.flashSize !== undefined && flashEnd > expected.flashSize)
    add("flash-too-small", "This device does not have enough storage for this firmware.");
  return problems;
}
