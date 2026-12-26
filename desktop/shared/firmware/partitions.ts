// ESP-IDF binary partition table, ported from parse_partitions, flash_layout and the
// NVS guard's rounding in scripts/firmware_images.py. Keep the two in step.

/** Flash erases whole sectors (SECTOR in scripts/firmware_images.py). */
export const SECTOR_SIZE = 0x1000;

// Binary format (ESP-IDF partition table; the same numbers parse_partitions uses).
const ENTRY_SIZE = 32;
/** Bytes AA 50 read little-endian. Anything else, including the EBEB MD5 entry and 0xFFFF, ends the table. */
const ENTRY_MAGIC = 0x50aa;
const LABEL_AT = 12;
const LABEL_SIZE = 16;
const TYPE_APP = 0;
const TYPE_DATA = 1;
const SUBTYPE_OTADATA = 0;
const SUBTYPE_NVS = 2;

export interface Partition {
  label: string;
  type: number;
  subtype: number;
  offset: number;
  size: number;
}

export interface Region {
  offset: number;
  size: number;
}

export interface FlashLayout {
  nvs: Region;
  otadata: Region;
  app: Region;
}

/** The first sector boundary at or after `end`. */
export function sectorEnd(end: number): number {
  return Math.ceil(end / SECTOR_SIZE) * SECTOR_SIZE;
}

/**
 * Entries in table order. Like the Python, it does not verify the MD5 entry and ignores a
 * trailing partial entry. Throws on a duplicate or non-ASCII label.
 */
export function parsePartitions(data: Uint8Array): Partition[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const entries: Partition[] = [];
  const labels = new Set<string>();
  for (let at = 0; at + ENTRY_SIZE <= data.byteLength; at += ENTRY_SIZE) {
    if (view.getUint16(at, true) !== ENTRY_MAGIC) break;
    const raw = data.subarray(at + LABEL_AT, at + LABEL_AT + LABEL_SIZE);
    let length = raw.length;
    while (length > 0 && raw[length - 1] === 0) length--;
    const name = raw.subarray(0, length);
    if (name.some((byte) => byte > 0x7f)) throw new Error("Partition label is not ASCII");
    const label = String.fromCharCode(...name);
    if (labels.has(label)) throw new Error(`Duplicate partition label ${label}`);
    labels.add(label);
    entries.push({
      label,
      type: view.getUint8(at + 2),
      subtype: view.getUint8(at + 3),
      offset: view.getUint32(at + 4, true),
      size: view.getUint32(at + 8, true),
    });
  }
  return entries;
}

/** The first nvs, otadata and app partitions. Throws when one is missing. */
export function flashLayout(table: readonly Partition[]): FlashLayout {
  const nvs = table.find((p) => p.type === TYPE_DATA && p.subtype === SUBTYPE_NVS);
  const otadata = table.find((p) => p.type === TYPE_DATA && p.subtype === SUBTYPE_OTADATA);
  const app = table.find((p) => p.type === TYPE_APP);
  if (!nvs || !otadata || !app) throw new Error("Partition table needs nvs, otadata and an app partition");
  const region = (p: Partition): Region => ({ offset: p.offset, size: p.size });
  return { nvs: region(nvs), otadata: region(otadata), app: region(app) };
}
