import { describe, expect, it } from "vitest";
import { checkImageSet, type DeviceExpectations, type ImageHeads } from "../../shared/firmware/checkImageSet";
import type { ImagePart, PartName } from "../../shared/firmware/imageSet";
import { DEFAULT_PARTS, S3, imageHead, makeParts, partitionTable, type Row } from "./helpers";

type Over = Partial<Record<PartName, Partial<ImagePart>>>;

function codes(over: Over = {}, rows: Row[] = DEFAULT_PARTS, expected: DeviceExpectations = S3, heads?: ImageHeads): string[] {
  const table = partitionTable(rows);
  return checkImageSet({ parts: makeParts(table, over) }, table, expected, heads).map((p) => p.code);
}

describe("checkImageSet", () => {
  it("passes the default layout with matching headers", () => {
    expect(codes({}, DEFAULT_PARTS, S3, { "bootloader.bin": imageHead(9), "firmware.bin": imageHead(9) })).toEqual([]);
  });

  it("takes offsets from the partition table", () => {
    const rows: Row[] = [["nvs", 1, 2, 0x9000, 0x4000], ["otadata", 1, 0, 0xd000, 0x2000], ["app0", 0, 0x10, 0x20000, 0x100000]];
    expect(codes({ "boot_app0.bin": { offset: 0xd000 }, "firmware.bin": { offset: 0x20000 } }, rows)).toEqual([]);
    expect(codes({}, rows)).toEqual(["otadata-offset", "app-offset"]);
  });

  it("refuses a bootloader that reaches NVS", () => {
    expect(codes({ "bootloader.bin": { size: 0x5000 + 0x9000 } })).toContain("overlaps-nvs");
  });

  it("counts whole sectors: one byte into the NVS sector is an overlap", () => {
    expect(codes({ "partitions.bin": { size: 0x1000 } })).not.toContain("overlaps-nvs");
    expect(codes({ "partitions.bin": { size: 0x1001 } })).toContain("overlaps-nvs");
  });

  it("refuses parts that overlap each other", () => {
    expect(codes({ "bootloader.bin": { size: 0x8001 } })).toContain("parts-overlap");
  });

  it("refuses empty and unaligned parts", () => {
    expect(codes({ "bootloader.bin": { size: 0 } })).toContain("part-empty");
    expect(codes({ "firmware.bin": { offset: 0x10100 } })).toContain("part-unaligned");
  });

  it("refuses firmware larger than its partition", () => {
    expect(codes({ "firmware.bin": { size: 0x640000 } })).toEqual([]);
    expect(codes({ "firmware.bin": { size: 0x640001 } })).toEqual(["app-too-large"]);
  });

  it("refuses a misplaced partition table or bootloader", () => {
    expect(codes({ "partitions.bin": { offset: 0x7000 } })).toContain("partition-table-offset");
    expect(codes({}, DEFAULT_PARTS, { ...S3, bootloaderOffset: 0x1000 })).toEqual(["bootloader-offset"]);
  });

  it("refuses a wrong otadata size", () => {
    expect(codes({ "boot_app0.bin": { size: 0x1000 } })).toEqual(["otadata-size"]);
  });

  it("refuses wrong chip ids and non-images", () => {
    expect(codes({}, DEFAULT_PARTS, S3, { "firmware.bin": imageHead(5) })).toEqual(["image-chip"]);
    expect(codes({}, DEFAULT_PARTS, S3, { "bootloader.bin": new Uint8Array(24) })).toEqual(["image-header"]);
    expect(codes({}, DEFAULT_PARTS, S3, { "bootloader.bin": imageHead(9).subarray(0, 8) })).toEqual(["image-header"]);
  });

  it("refuses a flash that is too small, and skips the check when unknown", () => {
    expect(codes({}, DEFAULT_PARTS, { ...S3, flashSize: 0x800000 })).toEqual(["flash-too-small"]);
    expect(codes({}, DEFAULT_PARTS, { ...S3, flashSize: undefined })).toEqual([]);
  });

  it("refuses missing or repeated parts", () => {
    const table = partitionTable();
    const [a, b, c] = makeParts(table);
    for (const parts of [[a!, b!, c!], [a!, b!, c!, c!]]) {
      expect(checkImageSet({ parts }, table, S3).map((p) => p.code)).toEqual(["parts-invalid"]);
    }
  });

  it("refuses bad, incomplete or mismatched partition tables", () => {
    const row: Row = ["nvs", 1, 2, 0x9000, 0x5000];
    expect(codes({}, [row, row])).toContain("partition-table-unreadable");
    expect(codes({}, [row])).toContain("partition-table-incomplete");
    expect(codes({ "partitions.bin": { size: 4 } })).toContain("partition-bytes-size");
  });
});
