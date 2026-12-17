import { test } from "node:test";
import assert from "node:assert/strict";
import { glyphSource, layoutText, petRect, textWidth, textX } from "../src/lib/screen/layout";
import { animationFrame } from "../src/lib/screen/pet";
import { steepAt, steepSlots } from "../src/lib/screen/steep";
import type { TextElementSpec } from "../src/lib/screen/types";
import { activeThemeId, readScreen } from "../src/lib/theme";

const spec = readScreen("steeping");
const texts = spec.elements.filter((e): e is TextElementSpec => e.type === "text");

test("the steeping screen is read from the sprout theme", () => {
  assert.equal(activeThemeId(), "sprout");
  assert.equal(spec.size, 234);
  assert.equal(spec.background, "pet");
  assert.equal(spec.elements.length, 4);
  const [steep, time, status] = texts;
  assert.deepEqual([steep.at, steep.bind, steep.chars, steep.align], [[117, 30], "steep", 11, "center"]);
  assert.deepEqual([time.at, time.bind, time.style.scale], [[117, 50], "time_left", 3]);
  assert.deepEqual(time.style, { color: "#4a352a", outline: "#f6f0d8", scale: 3 });
  assert.deepEqual([status.at, status.bind], [[117, 98], "status"]);
  assert.deepEqual(spec.elements[3], { type: "pet", at: [117, 196], scale: 2 });
  assert.deepEqual(spec.font.cell, [8, 14]);
  assert.equal(spec.art.font, "device/font.png");
});

test("steeps wrap, each lasting its seconds plus the 0:00 tick", () => {
  const steeps = [2, 1];
  const seen = Array.from({ length: 7 }, (_, t) => steepAt(steeps, t));
  assert.deepEqual(seen.map((v) => v.time), ["0:02", "0:01", "0:00", "0:01", "0:00", "0:02", "0:01"]);
  assert.deepEqual(seen.map((v) => v.steepIndex), [0, 0, 0, 1, 1, 0, 0]);
  assert.equal(seen[3].label, "STEEP 2/2");
  assert.deepEqual(steepSlots(steeps, 0), { steep: "STEEP 1/2", time_left: "0:02", status: "A pause 2x skip" });
});

test("text width is n*9*s - s", () => {
  for (const [n, s] of [[1, 1], [5, 3], [11, 1], [16, 2]]) assert.equal(textWidth(n, s, spec.font), n * 9 * s - s);
  assert.equal(textWidth(0, 3, spec.font), 0);
});

test("text x follows the firmware for each alignment", () => {
  const el = { ...texts[1], chars: 5 }; // scale 3: box 5*27-3 = 132
  const at = (align: TextElementSpec["align"], value: string) => textX({ ...el, align, at: [117, 50] }, value, spec.font);
  assert.equal(at("center", "0:15"), 117 - 66 + Math.trunc((132 - 105) / 2));
  assert.equal(at("left", "0:15"), 117);
  assert.equal(at("right", "0:15"), 117 - 132 + 132 - 105);
  assert.equal(at("center", "10:00"), 117 - 66);
});

test("glyphs come from the sheet grid and unknown characters only advance", () => {
  assert.deepEqual(glyphSource(spec.font, "a"), { x: 1, y: 1, w: 8, h: 14 });
  assert.deepEqual(glyphSource(spec.font, "N"), { x: 1, y: 16, w: 8, h: 14 });
  assert.equal(glyphSource(spec.font, " "), null);
  const placed = layoutText(texts[0], "A B", spec.font);
  assert.deepEqual(placed.map((g) => g.x), [placed[0].x, placed[0].x + 18]);
});

test("the pet rectangle is anchored at its bottom centre", () => {
  assert.deepEqual(petRect(spec.elements[3] as never, spec.pet), { x: 85, y: 132, w: 64, h: 64 });
});

test("pet frames step by elapsed time, looping or holding", () => {
  const loop = { frames: [5, 6], fps: 2, loop: true };
  assert.deepEqual([0, 499, 500, 1000].map((t) => animationFrame(loop, t)), [5, 5, 6, 5]);
  const once = { frames: [1, 2, 3], fps: 10, loop: false };
  assert.deepEqual([0, 100, 5000].map((t) => animationFrame(once, t)), [1, 2, 3]);
});
