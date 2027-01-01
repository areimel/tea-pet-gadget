import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { writeValue } from "../../shared/edits/values";
import { dragTo, hasMoved, nudgeDelta, nudgeMergeKey, startDrag, withPosition } from "../../renderer/apps/themes/dragModel";
import { fitZoom } from "../../renderer/apps/themes/zoomModel";
import { atPath, moveElement, nudgeElement } from "../../shared/edits/elements";
import { fieldsFor } from "../../shared/edits/elementFields";
import {
  backgroundOptions, colourNames, describeElement, elementsOf, pointOf, problemsUnder, screenIds, screenName, spriteFiles, styleNames,
} from "../../shared/edits/themes";
import type { Contract, ValidationResult } from "../../shared/ipc/content";
import { parse, setIn } from "../../shared/yaml";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";

const sprout = readFileSync(resolve(firmwareDir, "ui/themes/sprout/theme.yaml"), "utf8");
const value = (text: string): unknown => { const r = parse(text); if (!r.ok) throw new Error(r.message); return r.value; };
const theme = value(sprout);

/** The lines that differ between two texts of equal length, as [before, after]. */
function changed(before: string, after: string): [string, string][] {
  const a = before.split("\n"), b = after.split("\n");
  expect(b.length).toBe(a.length);
  return a.flatMap((line, i): [string, string][] => (line === b[i] ? [] : [[line.trim(), (b[i] as string).trim()]]));
}

// Only the shape the field rules read; the real lists come from content:contract.
const contract: Pick<Contract, "elementTypes"> = {
  elementTypes: {
    text: { required: ["type", "at", "style"], optional: ["align", "text", "bind", "chars"] },
    pet: { required: ["type", "at"], optional: ["scale"] },
    button: { required: ["type", "at", "size", "label", "style", "sprite", "focus_sprite", "action"], optional: [] },
  },
};

describe("reading the theme", () => {
  it("lists screens in the file's order, and colours, styles and pictures", () => {
    expect(screenIds(theme).slice(0, 3)).toEqual(["menu", "demo", "about"]);
    expect(colourNames(theme)).toContain("ink");
    expect(styleNames(theme)).toContain("title");
    expect(spriteFiles(theme)).toContainEqual(["button", "button.png"]);
    expect(elementsOf(theme, "menu").length).toBe(5);
  });
  it("copes with any shape", () => {
    for (const odd of [undefined, null, 3, "x", [], { screens: [1] }, { screens: { menu: 4 } }, { sprites: { a: 1 } }]) {
      expect(elementsOf(odd, "menu")).toEqual([]);
      expect(colourNames(odd)).toEqual([]);
      expect(spriteFiles(odd)).toEqual([]);
      expect(startDrag(odd, "menu", 0, 1, 1)).toBeNull();
    }
    expect(describeElement(null)).toEqual({ type: "", title: "Unknown", detail: "" });
    expect(pointOf([1, "2"])).toBeNull();
  });
  it("names screens and elements for people", () => {
    expect([screenName("menu"), screenName("brand_new"), screenName("toString")]).toEqual(["Start menu", "brand_new", "toString"]);
    const menu = elementsOf(theme, "menu");
    expect(describeElement(menu[0])).toMatchObject({ title: "Text", detail: '"TEA PET"' });
    expect(describeElement(menu[1])).toMatchObject({ title: "Button", detail: '"TIMER"' });
    expect(describeElement(menu[4])).toMatchObject({ detail: "shows update_hint" });
  });
  it("finds the checker's messages at or below a path", () => {
    const error = (keyPath: string, contentId: "theme:sprout" | "teas" = "theme:sprout") => ({ file: "theme.yaml", contentId, keyPath, message: keyPath });
    const result: ValidationResult = { ok: false, ran: true, warnings: [], errors: [
      error("screens.menu.elements[1].at"), error("screens.menu.elements[10]"), error("screens.menu", "teas")] };
    expect(problemsUnder(result, "theme:sprout", ["screens", "menu", "elements", 1])).toEqual(["screens.menu.elements[1].at"]);
    expect(problemsUnder(result, "theme:sprout", ["screens", "menu"]).length).toBe(2);
    expect(problemsUnder(null, "theme:sprout", ["screens"])).toEqual([]);
  });
});

describe("dragging", () => {
  it("keeps the grab point and ignores a click", () => {
    const drag = startDrag(theme, "menu", 1, 70, 80);
    expect(drag).toMatchObject({ start: [67, 76], offset: [3, 4] });
    if (!drag) return;
    expect(hasMoved(dragTo(drag, 70, 80))).toBe(false);
    expect(dragTo(drag, 80, 70).at).toEqual([77, 66]);
    expect(dragTo(drag, -50, 500).at).toEqual([-53, 496]); // never clamped: the checker judges
  });
  it("changes only the moved element's line", () => {
    expect(changed(sprout, moveElement(sprout, "menu", 0, [100, 50]))).toEqual([[
      '- { type: text, at: [117, 46], align: center, style: title, text: "TEA PET" }',
      '- { type: text, at: [100, 50], align: center, style: title, text: "TEA PET" }']]);
    // A button's mapping spans two lines; only the one with `at` moves.
    const button = changed(sprout, moveElement(sprout, "menu", 1, [60, 76]));
    expect(button.length).toBe(1);
    expect(button[0]?.[1]).toContain("at: [60, 76]");
    expect(changed(sprout, moveElement(sprout, "timer_home", 2, [117, 160]))[0]?.[1]).toBe("- { type: pet, at: [117, 160] }");
  });
  it("previews the move without touching the document", () => {
    const moved = withPosition(theme, "menu", 0, [1, 2]);
    expect(elementsOf(moved, "menu")[0]).toMatchObject({ at: [1, 2], text: "TEA PET" });
    expect(elementsOf(theme, "menu")[0]).toMatchObject({ at: [117, 46] });
    expect(elementsOf(moved, "demo")).toBe(elementsOf(theme, "demo"));
  });
  it("nudges by one pixel, or eight with Shift, adding up", () => {
    expect([nudgeDelta("ArrowLeft", false), nudgeDelta("ArrowDown", true), nudgeDelta("a", false)]).toEqual([[-1, 0], [0, 8], null]);
    const twice = nudgeElement(nudgeElement(sprout, "menu", 0, [1, 0]), "menu", 0, [0, -8]);
    expect(changed(sprout, twice)[0]?.[1]).toContain("at: [118, 38]");
    expect(nudgeElement(sprout, "menu", 99, [1, 0])).toBe(sprout);
    expect(nudgeMergeKey("menu", 1)).not.toBe(nudgeMergeKey("menu", 2));
  });
});

describe("edits of the panels", () => {
  it("change only their own line", () => {
    expect(changed(sprout, writeValue(sprout, ["colors", "ink"], "#000000"))).toEqual([
      ['ink: "#4a352a"', 'ink: "#000000"']]);
    for (const [path, next] of [
      [["styles", "text", "color"], "sky"], [["layout", "buttons", "a", "angle"], -50],
      [["layout", "notice", "at", 1], 180], [["screens", "menu", "background"], "cream"],
      [[...atPath("menu", 0), 1], 40], [["screens", "menu", "elements", 0, "text"], "TEA"],
    ] as const) {
      expect(changed(sprout, setIn(sprout, [...path], next)).length, path.join(".")).toBe(1);
    }
  });
  it("adds and removes an optional key of a one-line style", () => {
    const added = writeValue(sprout, ["styles", "label", "outline"], "cream", true);
    expect(changed(sprout, added).length).toBe(1);
    expect(value(writeValue(added, ["styles", "label", "outline"], "", true))).toEqual(theme);
    expect(changed(sprout, writeValue(sprout, ["styles", "title", "scale"], "", true)).length).toBe(1);
  });
});

describe("element fields", () => {
  const menu = elementsOf(theme, "menu");
  it("offers only what the editor and the contract both allow", () => {
    expect(fieldsFor(contract, menu[0])).toEqual({ position: true, fields: ["text", "style", "align"], readOnly: [] });
    expect(fieldsFor(contract, menu[4])).toEqual({ position: true, fields: ["style", "align", "chars"], readOnly: [["bind", "update_hint"]] });
    const button = fieldsFor(contract, menu[1]);
    expect(button.fields).toEqual(["style"]);
    expect(button.readOnly.map(([k]) => k)).toEqual(["size", "label", "sprite", "focus_sprite", "action"]);
    expect(button.readOnly[0]).toEqual(["size", "100, 26"]);
    expect(fieldsFor(contract, elementsOf(theme, "tea_picker")[4]).fields).toEqual(["scale"]);
    expect(fieldsFor(contract, elementsOf(theme, "timer_home")[2]).fields).toEqual([]);
  });
  it("is all read-only without the contract or for an unknown type", () => {
    for (const got of [fieldsFor(null, menu[0]), fieldsFor(contract, { type: "toString", at: [1, 2] })]) {
      expect(got.position).toBe(false);
      expect(got.fields).toEqual([]);
      expect(got.readOnly.map(([k]) => k)).toContain("at");
    }
  });
});

describe("backgroundOptions", () => {
  it("offers the pet's picture and each colour", () => {
    expect(backgroundOptions(theme).map((o) => o.value)).toEqual(["pet", ...colourNames(theme)]);
  });
});

describe("the preview's starting zoom", () => {
  it("is 2x only where the picture and its rim fit", () => {
    expect([fitZoom(0, 100), fitZoom(205, 100), fitZoom(206, 100), fitZoom(2000, 100)]).toEqual([1, 1, 2, 2]);
  });
});
