// The same synthetic inputs as scripts/tests/packaging_support.py.
import type { DeviceExpectations } from "../../shared/firmware/checkImageSet";
import { PART_NAMES, type ImagePart, type PartName } from "../../shared/firmware/imageSet";

export type Row = [label: string, type: number, subtype: number, offset: number, size: number];

export const DEFAULT_PARTS: Row[] = [
  ["nvs", 1, 2, 0x9000, 0x5000], ["otadata", 1, 0, 0xe000, 0x2000],
  ["app0", 0, 0x10, 0x10000, 0x640000], ["app1", 0, 0x11, 0x650000, 0x640000],
  ["spiffs", 1, 0x82, 0xc90000, 0x360000], ["coredump", 1, 3, 0xff0000, 0x10000],
];

export function partitionTable(rows: Row[] = DEFAULT_PARTS): Uint8Array {
  const data = new Uint8Array(rows.length * 32);
  const view = new DataView(data.buffer);
  rows.forEach(([label, type, subtype, offset, size], i) => {
    const at = i * 32;
    view.setUint16(at, 0x50aa, true);
    view.setUint8(at + 2, type);
    view.setUint8(at + 3, subtype);
    view.setUint32(at + 4, offset, true);
    view.setUint32(at + 8, size, true);
    for (let c = 0; c < label.length; c++) data[at + 12 + c] = label.charCodeAt(c);
  });
  return data;
}

export function imageHead(chipId: number): Uint8Array {
  const head = new Uint8Array(24);
  head[0] = 0xe9;
  new DataView(head.buffer).setUint16(12, chipId, true);
  return head;
}

export const S3: DeviceExpectations = { bootloaderOffset: 0, imageChipId: 9, partitionsOffset: 0x8000, flashSize: 0x1000000 };

export function makeParts(table: Uint8Array, over: Partial<Record<PartName, Partial<ImagePart>>> = {}): ImagePart[] {
  const base: Record<PartName, [offset: number, size: number]> = {
    "bootloader.bin": [0, 0x5000],
    "partitions.bin": [0x8000, table.length],
    "boot_app0.bin": [0xe000, 0x2000],
    "firmware.bin": [0x10000, 0x100000],
  };
  return PART_NAMES.map((name) => ({ name, offset: base[name][0], size: base[name][1], sha256: "a".repeat(64), ...over[name] }));
}
