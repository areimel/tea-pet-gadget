import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createScreenRenderer,
  elementRect,
  ninePlan,
  parseScreen,
  type ScreenHints,
  type SliceSource,
} from "../src/lib/screen";
import { createCanvas, fakeArt, fakeContext } from "./helpers/context";
import { pet, rawTheme, renderSpec, spriteImages, theme } from "./helpers/theme";

const hints: ScreenHints = { a: "OPEN", b: "NEXT", notice: ["A+B: Main Menu"] };

test("every screen parses with every element at its YAML index", () => {
  const names = Object.keys(rawTheme.screens);
  assert.ok(names.length > 0);
  assert.deepEqual(Object.keys(theme.screens), names);
  for (const name of names) {
    const raw = rawTheme.screens[name]!.elements;
    assert.deepEqual(theme.screens[name]!.elements.map((e) => e.type), raw.map((e) => e.type), name);
  }
});

test("a whole theme carries colours, styles, sprites and layout", () => {
  assert.ok(Object.keys(theme.colors).length > 0);
  assert.ok(Object.values(theme.styles).every((s) => /^#[0-9a-f]{6}$/i.test(s.color)));
  assert.ok(Object.values(theme.sprites).some((s) => s.slice.some((n) => n > 0)));
  assert.notEqual(theme.font, theme.noticeFont);
});

test("parse errors name the key path", () => {
  const broken = { screens: { x: { background: "pet", elements: [{ type: "nope", at: [0, 0] }] } } };
  assert.throws(() => parseScreen(broken, "x", { petScale: 1 }), /screens\.x\.elements\[0\]\.type/);
});

test("every screen draws through a recording context", () => {
  for (const name of Object.keys(theme.screens)) {
    const spec = renderSpec(name);
    const slots = Object.fromEntries(
      spec.elements.flatMap((e) => (e.type === "text" && e.bind ? [[e.bind, "8".repeat(e.chars)]] : [])),
    );
    const { ctx, calls } = fakeContext();
    const renderer = createScreenRenderer(ctx, spec, fakeArt(), { createCanvas });
    assert.equal(renderer.draw(slots, 0, hints), true, name);
    assert.ok(calls.length > 0, name);
    assert.equal(renderer.draw(slots, 0, hints), false, name);
  }
});

test("focus, state, motion and element edits each cause a redraw", () => {
  const spec = renderSpec("menu");
  const { ctx, calls } = fakeContext();
  const renderer = createScreenRenderer(ctx, spec, fakeArt(), { createCanvas });
  const buttons = spec.elements.flatMap((e, i) => (e.type === "button" ? [i] : []));
  assert.ok(buttons.length > 1);
  renderer.draw({}, 0, hints);
  assert.equal(renderer.draw({}, 0, hints, { focus: buttons[0]! }), false, "the first button is focused by default");
  calls.length = 0;
  assert.equal(renderer.draw({}, 0, hints, { focus: buttons[1]! }), true);
  const focused = spriteImages["button_focus"];
  const at = calls.find((c) => c.op === "drawImage" && c.args[0] === focused);
  assert.ok(at);
  const button = spec.elements[buttons[1]!]!;
  assert.ok(button.type === "button");
  assert.deepEqual([at.args[5], at.args[6]], [button.at[0] * 2, button.at[1] * 2]);
  spec.elements = spec.elements.map((e, i) => (i === buttons[1] ? { ...e, at: [1, 2] as [number, number] } : e));
  assert.equal(renderer.draw({}, 0, hints, { focus: buttons[1]! }), true);

  const petScreen = createScreenRenderer(fakeContext().ctx, renderSpec("steeping"), fakeArt(), { createCanvas });
  petScreen.draw({}, 0, hints);
  assert.equal(petScreen.draw({}, 150, hints), false);
  assert.equal(petScreen.draw({}, 150, hints, { state: "tea_ready" }), true);
  assert.equal(petScreen.draw({}, 300, hints, { state: "tea_ready" }), true, "the hop moves the pet");
});

const first = (type: string) => {
  for (const name of Object.keys(theme.screens)) {
    const spec = renderSpec(name);
    const index = spec.elements.findIndex((e) => e.type === type);
    if (index >= 0) return { spec, index, el: spec.elements[index]! };
  }
  throw new Error(`no ${type}`);
};

test("elementRect of a text is its reserved box", () => {
  const spec = renderSpec("steeping");
  // time_left: 5 characters at scale 3 with an outline, centred on x 117, top y 54.
  assert.deepEqual(elementRect(spec, 1), { x: 117 - 66 - 3, y: 54 - 3, w: 132 + 6, h: 42 + 6 });
  assert.equal(elementRect(spec, 99), null);
});

test("elementRect of a sprite needs its image size and scales it", () => {
  const base = renderSpec("menu");
  const name = Object.keys(theme.sprites)[0]!;
  const spec = { ...base, elements: [{ type: "sprite" as const, at: [10, 20] as [number, number], sprite: name, scale: 2 }] };
  const size = spriteImages[name]!;
  assert.deepEqual(elementRect(spec, 0, spriteImages), { x: 10, y: 20, w: size.width * 2, h: size.height * 2 });
  assert.equal(elementRect(spec, 0), null);
});

test("elementRect of a button, a QR code and a pet", () => {
  const button = first("button");
  assert.ok(button.el.type === "button");
  const [w, h] = button.el.size;
  assert.deepEqual(elementRect(button.spec, button.index), { x: button.el.at[0], y: button.el.at[1], w, h });
  const qr = first("qr");
  assert.ok(qr.el.type === "qr");
  assert.equal(elementRect(qr.spec, qr.index)?.w, qr.el.size);
  const petEl = first("pet");
  assert.ok(petEl.el.type === "pet");
  assert.equal(elementRect(petEl.spec, petEl.index)?.w, pet.frame[0] * petEl.el.scale);
});

// The cases of firmware/test/test_ui_layout/test_main.cpp.
const sprite = (width: number, height: number, ...slice: [number, number, number, number]): SliceSource => ({
  width,
  height,
  slice,
});
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

test("nine-slice: no borders is one piece at its natural size", () => {
  assert.deepEqual(ninePlan(sprite(16, 8, 0, 0, 0, 0), box(5, 6, 99, 99), 3), [
    { src: box(0, 0, 16, 8), dst: box(5, 6, 48, 24) },
  ]);
});

test("nine-slice: corners keep their size, edges and centre fill", () => {
  const out = ninePlan(sprite(10, 8, 2, 1, 3, 2), box(100, 50, 60, 40), 2);
  assert.equal(out.length, 9);
  assert.deepEqual(out[0], { src: box(0, 0, 2, 1), dst: box(100, 50, 4, 2) });
  assert.deepEqual(out[1], { src: box(2, 0, 5, 1), dst: box(104, 50, 50, 2) });
  assert.deepEqual(out[2], { src: box(7, 0, 3, 1), dst: box(154, 50, 6, 2) });
  assert.deepEqual(out[4], { src: box(2, 1, 5, 5), dst: box(104, 52, 50, 34) });
  assert.deepEqual(out[8], { src: box(7, 6, 3, 2), dst: box(154, 86, 6, 4) });
});

test("nine-slice: small and degenerate targets", () => {
  const bar = ninePlan(sprite(6, 4, 2, 0, 2, 0), box(0, 0, 30, 8), 1);
  assert.equal(bar.length, 3);
  assert.deepEqual([bar[1]!.dst.w, bar[1]!.dst.h], [26, 8]);
  const small = sprite(10, 10, 4, 4, 4, 4);
  const out = ninePlan(small, box(0, 0, 6, 20), 1);
  assert.equal(out.length, 6);
  assert.deepEqual([out[0]!.dst.w, out[1]!.dst.w, out[1]!.dst.x], [3, 3, 3]);
  assert.equal(ninePlan(small, box(0, 0, 0, 5), 1).length, 0);
  assert.equal(ninePlan(sprite(4, 4, 9, 9, 9, 9), box(0, 0, 20, 20), 1).length, 1);
});
