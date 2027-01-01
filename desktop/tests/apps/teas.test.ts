import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { addSteep, addTea, duplicateTea, formatSeconds, freeName, moveTea, readTeas, removeSteep, removeTea, teaSummary, teaTitle }
  from "../../shared/edits/teas";
import { teaPreview } from "../../renderer/apps/teas/teasPreview";
import { steepBar, steepNumber, steepStored, steepText } from "../../renderer/apps/teas/steepModel";
import { barBlocks, MAX_BLOCKS } from "../../renderer/components/common/steepBarsModel";
import { writeValue } from "../../shared/edits/values";
import type { Contract } from "../../shared/ipc/content";
import { parse } from "../../shared/yaml";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";

const REAL = readFileSync(resolve(firmwareDir, "teas.yaml"), "utf8");
const LINES = REAL.split("\n");
const HEADER = LINES.slice(0, LINES.indexOf("teas:"));

const teasOf = (text: string) => {
  const doc = parse(text);
  if (!doc.ok) throw new Error(doc.message);
  return readTeas(doc.value) ?? [];
};
const names = (text: string) => teasOf(text).map((t) => t.name);
/** The three lines of one tea in the real file. */
const block = (name: string) => {
  const at = LINES.indexOf(`  - name: ${name}`);
  return LINES.slice(at, at + 3).join("\n") + "\n";
};
const keepsHeader = (text: string) => expect(text.split("\n").slice(0, HEADER.length)).toEqual(HEADER);

describe("reading", () => {
  it("reads the real file", () => {
    const teas = teasOf(REAL);
    expect(teas.length).toBeGreaterThan(1);
    expect(teas[0]).toMatchObject({ readable: true, name: "Green", temp: 80, steeps: [15, 20, 25, 35, 50, 70] });
    expect(teaSummary(teas[0]!)).toBe("80 °C · 6 steeps");
  });
  it("survives any shape", () => {
    expect(readTeas(null)).toEqual([]);
    expect(readTeas({})).toEqual([]);
    expect(readTeas({ teas: null })).toEqual([]);
    for (const bad of [undefined, 3, "x", [], { teas: "x" }, { teas: {} }]) expect(readTeas(bad)).toBeNull();
    const [a, b, c] = readTeas({ teas: ["Green", null, { steeps: 5, name: 7 }] })!;
    expect(a).toMatchObject({ readable: false, name: "Green", steeps: null });
    expect(teaTitle(b!)).toBe("Unnamed tea");
    expect(c).toMatchObject({ readable: true, name: "7", steeps: null });
    expect(teaSummary(c!)).toBe("No temperature · 0 steeps");
  });
  it("formats seconds", () => {
    expect([0, 5, 90, 3600].map(formatSeconds)).toEqual(["0:00", "0:05", "1:30", "60:00"]);
    for (const bad of [-1, 1.5, "90", undefined, NaN]) expect(formatSeconds(bad)).toBe("");
  });
  it("finds a free name ignoring case", () => {
    const teas = readTeas({ teas: [{ name: "new TEA" }, { name: "New tea 2" }] })!;
    expect(freeName(teas, "New tea")).toBe("New tea 3");
    expect(freeName(teas, "Mint")).toBe("Mint");
  });
});

describe("edits on the real file", () => {
  it("adds a tea at the end in the file's style, changing nothing else", () => {
    const out = addTea(REAL);
    expect(out).toBe(`${REAL}  - name: New tea\n    temp_c: 90\n    steeps: [30]\n`);
    expect(names(addTea(out)).slice(-2)).toEqual(["New tea", "New tea 2"]);
  });
  it("duplicates after the original under a free name", () => {
    const out = duplicateTea(REAL, 0);
    expect(out).toBe(REAL.replace(block("Green"), block("Green") + block("Green").replace("Green", "Green 2")));
  });
  it("removes only that tea", () => {
    expect(removeTea(REAL, 1)).toBe(REAL.replace(block("White"), ""));
  });
  it("moves a tea", () => {
    const out = moveTea(REAL, 1, 0);
    expect(out).toBe(REAL.replace(block("Green") + block("White"), block("White") + block("Green")));
    expect(moveTea(out, 0, 1)).toBe(REAL);
  });
  it("changes one steep, or one field", () => {
    const out = writeValue(REAL, ["teas", 0, "steeps", 1], 22);
    expect(out).toBe(REAL.replace("[15, 20, 25, 35, 50, 70]", "[15, 22, 25, 35, 50, 70]"));
    keepsHeader(writeValue(REAL, ["teas", 2, "temp_c"], "hot"));
  });
  it("adds a steep like the last one and removes one", () => {
    expect(addSteep(REAL, 0)).toBe(REAL.replace("35, 50, 70]", "35, 50, 70, 70]"));
    expect(removeSteep(REAL, 0, 0)).toBe(REAL.replace("[15, 20, 25, 35, 50, 70]", "[20, 25, 35, 50, 70]"));
  });
  it("can empty the steeps and the list, and start again", () => {
    let text = "# mine\nteas:\n  - name: A\n    temp_c: 80\n    steeps: [10]\n";
    text = removeSteep(text, 0, 0);
    expect(teasOf(text)[0]?.steeps).toEqual([]);
    expect(teasOf(addSteep(text, 0))[0]?.steeps).toEqual([30]);
    text = removeTea(text, 0);
    expect(teasOf(text)).toEqual([]);
    const again = addTea(text);
    expect(names(again)).toEqual(["New tea"]);
    expect(again.startsWith("# mine\n")).toBe(true);
  });
  it("creates the list or the steeps when missing", () => {
    for (const text of ["# c\n", "teas:\n", "other: 1\n"]) expect(names(addTea(text))).toEqual(["New tea"]);
    for (const text of ["teas:\n  - name: A\n", "teas:\n  - name: A\n    steeps: 5\n"]) {
      expect(teasOf(addSteep(text, 0))[0]?.steeps).toEqual([30]);
    }
  });
});

describe("preview", () => {
  const contract = {
    screens: ["tea_picker"], slots: ["tea_name", "tea_temp", "tea_index", "tea_steeps", "next_time", "pet_name"],
    slotExamples: { tea_name: "X", tea_temp: "1C", tea_index: "2/6", tea_steeps: "7 STEEPS", next_time: "9:99", pet_name: "P" },
  } as unknown as Contract;
  const teas = teasOf(REAL);
  it("fills what the tea knows, written as the device writes it", () => {
    expect(teaPreview(contract, teas[0], 0, teas.length)).toEqual({ screen: "tea_picker", slots: {
      tea_name: "Green", tea_temp: "80C", tea_index: `1/${teas.length}`, tea_steeps: "6 STEEPS", next_time: "0:15", pet_name: "P",
    } });
  });
  it("keeps the examples for what it cannot fill", () => {
    const [bare] = readTeas({ teas: [{ name: "A" }] })!;
    expect(teaPreview(contract, bare, 0, 1)?.slots).toMatchObject({ tea_temp: "", tea_index: "1/1", tea_steeps: "7 STEEPS", next_time: "9:99" });
  });
  it("is hidden when the contract lacks the screen or a slot", () => {
    expect(teaPreview(null, teas[0], 0, 1)).toBeNull();
    expect(teaPreview(contract, undefined, 0, 1)).toBeNull();
    expect(teaPreview({ ...contract, screens: [] }, teas[0], 0, 1)).toBeNull();
    expect(teaPreview({ ...contract, slots: ["tea_name"] }, teas[0], 0, 1)).toBeNull();
  });
});

describe("steep times", () => {
  it("reads minutes:seconds or seconds, and keeps anything else", () => {
    expect(["1:30", "90", " 0:05 ", "1:", "soon", ""].map(steepStored)).toEqual([90, 90, 5, "1:", "soon", ""]);
    expect([steepNumber("1:30"), steepNumber("1:")]).toEqual([90, null]);
  });
  it("shows a stored value", () => {
    expect([90, -5, 1.5, "soon", undefined].map(steepText)).toEqual(["1:30", "-5", "1.5", "soon", ""]);
    expect(steepBar(30, false)).toEqual({ label: "0:30", seconds: 30, error: false });
    expect(steepBar("soon", true)).toEqual({ label: "soon", seconds: null, error: true });
  });
  it("draws bars in blocks against the longest", () => {
    expect(barBlocks([10, 45, 90])).toEqual([1, Math.round(MAX_BLOCKS / 2), MAX_BLOCKS]);
    expect(barBlocks([null, 0, -5, NaN])).toEqual([1, 1, 1, 1]);
    expect(barBlocks([])).toEqual([]);
  });
});
