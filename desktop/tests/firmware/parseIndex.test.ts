import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { matchesPart, sha256Hex } from "../../shared/firmware/hash";
import { PART_NAMES } from "../../shared/firmware/imageSet";
import { parseIndex } from "../../shared/firmware/parseIndex";

const text = readFileSync(resolve(__dirname, "../../../web/tests/fixtures/index.json"), "utf8");

type Part = Record<string, unknown>;
interface Index { [key: string]: unknown; boards: { [key: string]: unknown; parts: Part[] }[] }

const fixture = (): Index => JSON.parse(text) as Index;

function code(change: (index: Index, parts: Part[]) => void): string {
  const index = fixture();
  change(index, index.boards[0]!.parts);
  const result = parseIndex(index, "stopwatch");
  return result.ok ? "ok" : result.error.code;
}

describe("parseIndex", () => {
  it("reads the site's fixture", () => {
    const result = parseIndex(fixture(), "stopwatch");
    if (!result.ok) throw new Error(result.error.message);
    expect(result.set).toMatchObject({ boardId: "stopwatch", boardLabel: "M5Stack Stopwatch", chipFamily: "ESP32-S3", version: "v1.2.3" });
    expect(result.set.id).toBe(result.set.parts[3]!.sha256);
    expect(result.set.parts.map((p) => p.name)).toEqual([...PART_NAMES]);
    expect(result.set.parts.map((p) => p.offset)).toEqual([0, 0x8000, 0xe000, 0x10000]);
    expect(result.files.map((f) => f.path)).toEqual(PART_NAMES.map((n) => `stopwatch/${n}`));
  });

  it("returns the parts in PART_NAMES order whatever the file says", () => {
    const index = fixture();
    index.boards[0]!.parts.reverse();
    const result = parseIndex(index, "stopwatch");
    expect(result.ok && result.set.parts.map((p) => p.name)).toEqual([...PART_NAMES]);
  });

  it.each([
    "/etc/firmware.bin", "../firmware.bin", "stopwatch/../../firmware.bin", "stopwatch\\firmware.bin",
    "https://evil.example/firmware.bin", "//evil.example/firmware.bin", "file:firmware.bin", "C:/firmware.bin",
    "%2e%2e/firmware.bin", "./firmware.bin", "stopwatch//firmware.bin", "firmware.bin?x=1", "",
  ])("refuses the path %j", (path) => {
    expect(code((_i, parts) => { parts[3]!.path = path; })).toBe("part-path");
  });

  it.each([-1, 1.5, "0", null, 2 ** 60])("refuses the offset or size %j", (bad) => {
    expect(code((_i, parts) => { parts[0]!.offset = bad; })).toBe("part-number");
    expect(code((_i, parts) => { parts[0]!.size = bad; })).toBe("part-number");
  });

  it("refuses an empty part and bad checksums", () => {
    expect(code((_i, parts) => { parts[0]!.size = 0; })).toBe("part-number");
    for (const bad of ["abc", "A".repeat(64), "g".repeat(64), 5])
      expect(code((_i, parts) => { parts[0]!.sha256 = bad; })).toBe("part-hash");
  });

  it("refuses missing, extra and duplicate parts", () => {
    expect(code((_i, parts) => { parts.pop(); })).toBe("parts-invalid");
    expect(code((_i, parts) => { parts.push({ ...parts[0], path: "stopwatch/other.bin" }); })).toBe("parts-invalid");
    expect(code((_i, parts) => { parts.push({ ...parts[0] }); })).toBe("parts-invalid");
    expect(code((_i, parts) => { parts[2] = { ...parts[3] }; })).toBe("parts-invalid");
  });

  it("refuses a merged image", () => {
    expect(code((_i, parts) => { parts.splice(1); })).toBe("merged-image");
    expect(code((_i, parts) => { parts[3]!.path = "stopwatch/firmware.factory.bin"; })).toBe("merged-image");
  });

  it("refuses the wrong shape", () => {
    expect(parseIndex(null, "stopwatch")).toMatchObject({ ok: false, error: { code: "index-invalid" } });
    expect(parseIndex(fixture(), "other")).toMatchObject({ ok: false, error: { code: "board-missing" } });
    expect(code((i) => { i.schemaVersion = 1; })).toBe("index-schema");
    expect(code((i) => { delete i.version; })).toBe("index-invalid");
    expect(code((i) => { delete i.boards[0]!.chip; })).toBe("board-invalid");
    expect(code((i) => { i.boards.push(i.boards[0]!); })).toBe("board-invalid");
  });
});

describe("hash", () => {
  it("compares bytes to a part", async () => {
    const data = new TextEncoder().encode("abc");
    const sha256 = await sha256Hex(data);
    expect(sha256).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await matchesPart({ size: 3, sha256 }, data)).toBe(true);
    expect(await matchesPart({ size: 4, sha256 }, data)).toBe(false);
  });
});
