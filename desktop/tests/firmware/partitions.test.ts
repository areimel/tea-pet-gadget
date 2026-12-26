import { describe, expect, it } from "vitest";
import { flashLayout, parsePartitions, sectorEnd } from "../../shared/firmware/partitions";
import { DEFAULT_PARTS, partitionTable, type Row } from "./helpers";

describe("parsePartitions", () => {
  it("reads the default 16 MB table", () => {
    const table = parsePartitions(partitionTable());
    expect(table.map((p) => [p.label, p.type, p.subtype, p.offset, p.size])).toEqual(DEFAULT_PARTS);
  });

  it("stops at the MD5 entry and the end marker", () => {
    const md5 = new Uint8Array(32).fill(0xff);
    md5.set([0xeb, 0xeb]);
    const data = new Uint8Array([...partitionTable(), ...md5, ...partitionTable([["late", 1, 2, 0, 1]])]);
    expect(parsePartitions(data)).toHaveLength(DEFAULT_PARTS.length);
    expect(parsePartitions(new Uint8Array(64).fill(0xff))).toEqual([]);
  });

  it("ignores a trailing partial entry and reads a view into a larger buffer", () => {
    const table = partitionTable();
    const padded = new Uint8Array(table.length + 24);
    padded.set(table, 7);
    expect(parsePartitions(padded.subarray(7, 7 + table.length + 10))).toHaveLength(DEFAULT_PARTS.length);
  });

  it("refuses duplicate labels", () => {
    const row: Row = ["nvs", 1, 2, 0x9000, 0x1000];
    expect(() => parsePartitions(partitionTable([row, row]))).toThrow("Duplicate partition label nvs");
  });
});

describe("flashLayout", () => {
  it("takes nvs, otadata and the first app from the table", () => {
    const layout = flashLayout(parsePartitions(partitionTable([
      ["nvs", 1, 2, 0x9000, 0x4000], ["otadata", 1, 0, 0xd000, 0x2000], ["app0", 0, 0x10, 0x20000, 0x100000],
    ])));
    expect(layout).toEqual({
      nvs: { offset: 0x9000, size: 0x4000 },
      otadata: { offset: 0xd000, size: 0x2000 },
      app: { offset: 0x20000, size: 0x100000 },
    });
  });

  it.each(["nvs", "otadata", "app"])("needs %s", (missing) => {
    const rows = DEFAULT_PARTS.filter(([label]) => !label.startsWith(missing));
    expect(() => flashLayout(parsePartitions(partitionTable(rows)))).toThrow("needs nvs");
  });

  it("rounds an end up to a sector", () => {
    expect([sectorEnd(0), sectorEnd(1), sectorEnd(0x1000), sectorEnd(0x1001)]).toEqual([0, 0x1000, 0x1000, 0x2000]);
  });
});
