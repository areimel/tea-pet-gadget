import { test } from "node:test";
import assert from "node:assert/strict";
import { ArcPixel, arcCharDegrees, arcSample, glyphSource, layoutText, petRect, textWidth, textX } from "../src/lib/screen/layout";
import { animationFrame } from "../src/lib/screen/pet";
import { steepAt, steepSlots } from "../src/lib/screen/steep";
import type { TextElementSpec } from "../src/lib/screen/types";
import { STEEPING_HINTS } from "../src/lib/deviceText";
import { activeThemeId, parseLayout, readScreen } from "../src/lib/theme";

const spec = readScreen("steeping");
const texts = spec.elements.filter((e): e is TextElementSpec => e.type === "text");

test("the steeping screen is read from the sprout theme", () => {
  assert.equal(activeThemeId(), "sprout");
  assert.equal(spec.size, 234);
  assert.equal(spec.background, "pet");
  assert.equal(spec.elements.length, 4);
  const [steep, time, status] = texts;
  assert.deepEqual([steep.at, steep.bind, steep.chars, steep.align], [[117, 36], "steep", 11, "center"]);
  assert.deepEqual([time.at, time.bind, time.style.scale], [[117, 54], "time_left", 3]);
  assert.deepEqual(time.style, { color: "#4a352a", outline: "#f6f0d8", scale: 3 });
  assert.deepEqual([status.at, status.bind], [[117, 102], "status"]);
  assert.deepEqual(spec.elements[3], { type: "pet", at: [117, 184], scale: 2 });
  assert.deepEqual(spec.font.cell, [8, 14]);
  assert.equal(spec.art.font, "device/font.png");
  assert.deepEqual(spec.noticeFont.cell, [5, 9]);
  assert.equal(spec.art.noticeFont, "device/font_notice.png");
});

test("steeps wrap, each lasting its seconds plus the 0:00 tick", () => {
  const steeps = [2, 1];
  const seen = Array.from({ length: 7 }, (_, t) => steepAt(steeps, t));
  assert.deepEqual(seen.map((v) => v.time), ["0:02", "0:01", "0:00", "0:01", "0:00", "0:02", "0:01"]);
  assert.deepEqual(seen.map((v) => v.steepIndex), [0, 0, 0, 1, 1, 0, 0]);
  assert.equal(seen[3].label, "STEEP 2/2");
  assert.deepEqual(steepSlots(steeps, 0), { steep: "STEEP 1/2", time_left: "0:02", status: "" });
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
  // the notice's font has lowercase of its own
  assert.deepEqual(glyphSource(spec.noticeFont, "A"), { x: 1, y: 1, w: 5, h: 9 });
  assert.deepEqual(glyphSource(spec.noticeFont, "a"), { x: 1, y: 21, w: 5, h: 9 });
  const placed = layoutText(texts[0], "A B", spec.font);
  assert.deepEqual(placed.map((g) => g.x), [placed[0].x, placed[0].x + 18]);
});

test("the pet rectangle is anchored at its bottom centre", () => {
  assert.deepEqual(petRect(spec.elements[3] as never, spec.pet), { x: 85, y: 120, w: 64, h: 64 });
});

test("pet frames step by elapsed time, looping or holding", () => {
  const loop = { frames: [5, 6], fps: 2, loop: true };
  assert.deepEqual([0, 499, 500, 1000].map((t) => animationFrame(loop, t)), [5, 5, 6, 5]);
  const once = { frames: [1, 2, 3], fps: 10, loop: false };
  assert.deepEqual([0, 100, 5000].map((t) => animationFrame(once, t)), [1, 2, 3]);
});

test("the global layout is read from the theme", () => {
  const { buttons, notice } = spec.layout;
  assert.deepEqual([buttons.radius, buttons.chars], [100, 7]);
  assert.deepEqual([buttons.a.angle, buttons.b.angle], [-45, 45]);
  assert.match(buttons.a.style.color, /^#[0-9a-f]{6}$/);
  assert.notEqual(buttons.a.style.color, buttons.b.style.color);
  assert.ok(buttons.a.style.outline && buttons.b.style.outline);
  assert.deepEqual([notice.at, notice.lineHeight, notice.chars], [[117, 183], 11, 25]);
  assert.equal(notice.font, "font_small.yaml");
});

test("layout parsing checks shape and names the key path", () => {
  const theme = `colors: {ink: "#000000", honey: "#f2b01e"}
styles: {k: {color: honey, outline: ink}}
layout:
  buttons: {radius: 90, chars: 5, a: {angle: -30, style: k}, b: {angle: 30, style: k}}
  notice: {at: [100, 150], line_height: 12, chars: 10, style: k}
`;
  const l = parseLayout(theme);
  assert.deepEqual([l.buttons.radius, l.buttons.b.angle, l.notice.lineHeight], [90, 30, 12]);
  assert.throws(() => parseLayout(theme.replace("style: k}, b", "style: nope}, b")), /layout\.buttons\.a: unknown style nope/);
  assert.throws(() => parseLayout(theme.replace("radius: 90", "radius: x")), /layout\.buttons\.radius/);
  assert.throws(() => parseLayout("colors: {}\n"), /no layout/);
});

// A solid 8x14 glyph for every letter, so the geometry can be checked without art.
const solid = (outline: boolean, text = "A") => ({
  font: spec.font,
  text,
  angle: 0,
  radius: 100,
  size: 234,
  outline,
  inkAt: (ch: string) => ch !== " ",
});

test("bent text: ink at the glyph, outline just outside, nothing elsewhere", () => {
  const arc = solid(true);
  assert.equal(arcSample(arc, 117, 10), ArcPixel.Ink); // radius 106.5: inside the cell, above the centre
  assert.equal(arcSample(arc, 117, 2), ArcPixel.Outline); // radius 114.5: one pixel above the glyph top
  assert.equal(arcSample(solid(false), 117, 2), ArcPixel.None);
  assert.equal(arcSample(arc, 117, 60), ArcPixel.None); // radius 56.5
  assert.equal(arcSample(arc, 200, 117), ArcPixel.None); // 90 degrees round
});

test("bent text turns with its angle and keeps characters a fixed step apart", () => {
  const right = { ...solid(false), angle: Math.PI / 2 };
  assert.equal(arcSample(right, 223, 116), ArcPixel.Ink); // 3 o'clock, radius 106.5
  assert.equal(arcSample(right, 117, 10), ArcPixel.None);
  // Two characters cover about 17 pixels at the mid radius, one covers about 8.
  const width = (text: string) =>
    Array.from({ length: 234 }, (_, x) => arcSample(solid(false, text), x, 10)).filter((p) => p === ArcPixel.Ink).length;
  assert.ok(width("A") >= 7 && width("A") <= 9);
  assert.ok(width("AB") >= 15 && width("AB") <= 17);
});

test("letter angles are centred on the label and step by advance over mid radius", () => {
  const f = spec.font;
  const mid = 100 + f.cell[1] / 2;
  const deg = (i: number) => arcCharDegrees(f, 100, "ABC", i);
  assert.ok(Math.abs(deg(0) + deg(2)) < 1e-9);
  assert.ok(Math.abs(deg(1)) < 1e-9);
  assert.ok(Math.abs(deg(1) - deg(0) - ((f.cell[0] + f.spacing) / mid) * (180 / Math.PI)) < 1e-9);
});

test("the running steeping hints are PAUSE on A, nothing on B, two notice lines", () => {
  assert.deepEqual(STEEPING_HINTS, { a: "PAUSE", b: "", notice: ["Double-Click A: Skip", "Hold B: End Session"] });
  assert.ok(STEEPING_HINTS.a.length <= spec.layout.buttons.chars);
  for (const line of STEEPING_HINTS.notice) {
    assert.ok(line.length <= spec.layout.notice.chars);
    for (const ch of line) assert.ok(ch === " " || glyphSource(spec.noticeFont, ch), ch);
  }
});
