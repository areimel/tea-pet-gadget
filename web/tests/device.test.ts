import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatSteep,
  headerComment,
  parsePet,
  parseTeas,
  pngSize,
  readPet,
  readTeas,
  spriteAnimation,
  steepLabel,
} from "../src/lib/device";

test("parseTeas reads names, temperatures and steeps", () => {
  const teas = parseTeas("teas:\n  - name: Green\n    temp_c: 80\n    steeps: [15, 20]\n");
  assert.deepEqual(teas, [{ name: "Green", tempC: 80, steeps: [15, 20] }]);
});

test("parseTeas rejects a file without teas or with bad steeps", () => {
  assert.throws(() => parseTeas("teas: []"), /no teas/);
  assert.throws(() => parseTeas("teas:\n  - name: A\n    temp_c: 80\n    steeps: [1.5]\n"), /teas\[0\]\.steeps/);
});

test("the repository's own teas.yaml and Sprout load", () => {
  assert.ok(readTeas().length > 0);
  const pet = readPet("sprout");
  assert.ok(pet.animations.idle.loop);
  assert.ok(Number.isInteger(pet.grid.columns) && Number.isInteger(pet.grid.rows));
});

test("parsePet works out the sheet grid and needs idle", () => {
  const yaml = "name: P\nsprite: { frame: [32, 32] }\nanimations:\n  idle: { frames: [5, 6], fps: 2, loop: true }\n  blink: { frames: [1], fps: 8 }\nstates:\n  brewing: { animation: blink, motion: hop }\n  lost: { animation: nope }\n";
  const pet = parsePet("p", yaml, [160, 480]);
  assert.deepEqual(pet.grid, { columns: 5, rows: 15 });
  assert.equal(pet.animations.blink.loop, false);
  assert.deepEqual(pet.states, { brewing: "blink" });
  assert.throws(() => parsePet("p", "name: P\nsprite: { frame: [32, 32] }\n", [32, 32]), /idle/);
});

test("pngSize reads the header and rejects other data", () => {
  const png = new Uint8Array(24);
  const view = new DataView(png.buffer);
  view.setUint32(0, 0x89504e47);
  view.setUint32(16, 160);
  view.setUint32(20, 480);
  assert.deepEqual(pngSize(png), [160, 480]);
  assert.throws(() => pngSize(new Uint8Array(24)), /not a PNG/);
});

test("formatSteep and steepLabel match the device's text", () => {
  assert.equal(formatSteep(15), "0:15");
  assert.equal(formatSteep(90), "1:30");
  assert.equal(formatSteep(3600), "60:00");
  assert.equal(steepLabel(1, 6), "STEEP 2/6");
});

test("headerComment keeps only the leading comment lines", () => {
  assert.equal(headerComment("# a\n# b\nteas:\n# c\n"), "# a\n# b");
  assert.equal(headerComment("# only"), "# only");
});

test("spriteAnimation steps through frames by sheet position", () => {
  const css = spriteAnimation("pet-idle", { frames: [5, 6], fps: 2, loop: true }, { columns: 5, rows: 15 });
  assert.equal(
    css.keyframes,
    "@keyframes pet-idle{0%{background-position:0% 7.143%}50%{background-position:25% 7.143%}}",
  );
  assert.equal(css.animation, "pet-idle 1s step-end infinite");
  assert.equal(css.first, "0% 7.143%");
  const once = spriteAnimation("x", { frames: [0], fps: 4, loop: false }, { columns: 1, rows: 1 });
  assert.equal(once.animation, "x 0.25s step-end 1 forwards");
  assert.equal(once.first, "0% 0%");
});
