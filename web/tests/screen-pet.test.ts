import { test } from "node:test";
import assert from "node:assert/strict";
import { readFirmwareFile } from "../src/lib/device";
import * as motion from "../src/lib/screen";
import { motionOffset, parsePetSpec, resolvePetState, type PetSpec } from "../src/lib/screen";

const anim = (frame: number) => ({ frames: [frame], fps: 1, loop: true });
const base: PetSpec = {
  frame: [32, 32],
  columns: 5,
  animations: { idle: anim(0), a: anim(1), b: anim(2) },
  states: {},
};

test("a defined pet state shows its animation and motion", () => {
  const pet: PetSpec = { ...base, states: { idle: "a", brewing: "b" }, motions: { brewing: "hop" } };
  assert.deepEqual(resolvePetState(pet, "brewing"), { animation: anim(2), motion: "hop" });
});

test("an undefined or bad state falls back to idle's entry, then the idle animation", () => {
  const withIdle: PetSpec = { ...base, states: { idle: "a", sleeping: "gone" }, motions: { idle: "pace" } };
  for (const state of ["poked", "sleeping"])
    assert.deepEqual(resolvePetState(withIdle, state), { animation: anim(1), motion: "pace" });
  const noIdle: PetSpec = { ...base, states: { idle: "gone" }, motions: { idle: "hop" } };
  assert.deepEqual(resolvePetState(noIdle, "brewing"), { animation: anim(0), motion: "none" });
});

test("parsePetSpec keeps valid states with their motions", () => {
  const pet = parsePetSpec(
    {
      name: "P",
      sprite: { frame: [16, 16], scale: 2 },
      animations: { idle: { frames: [0], fps: 1 } },
      states: { idle: { animation: "idle" }, tea_ready: { animation: "idle", motion: "hop" }, poked: { animation: "x" } },
    },
    [64, 32],
  );
  assert.deepEqual([pet.columns, pet.rows, pet.scale], [4, 2, 2]);
  assert.deepEqual(pet.motions, { idle: "none", tea_ready: "hop" });
  assert.equal("poked" in pet.states, false);
});

test("motion constants match lib/pet/src/PetMotion.h", () => {
  const header = readFirmwareFile("lib/pet/src/PetMotion.h");
  const found = [...header.matchAll(/constexpr \w+ ([A-Z_]+) = (\d+);/g)];
  assert.ok(found.length > 0);
  const exported: Record<string, unknown> = { ...motion };
  for (const [, name, value] of found) assert.equal(exported[name!], Number(value), name);
});

test("hop and pace offsets", () => {
  const all = (kind: "hop" | "pace", period: number) =>
    Array.from({ length: period * 2 }, (_, t) => motionOffset(kind, t));
  const hop = all("hop", motion.HOP_PERIOD_MS);
  assert.ok(hop.every((o) => o.dx === 0));
  assert.equal(Math.min(...hop.map((o) => o.dy)), -motion.HOP_PEAK_PX);
  assert.equal(Math.max(...hop.map((o) => o.dy)), 0);
  const pace = all("pace", motion.PACE_PERIOD_MS);
  assert.ok(pace.every((o, i) => o.dy === 0 && (i === 0 || Math.abs(o.dx - pace[i - 1]!.dx) <= 1)));
  assert.equal(Math.min(...pace.map((o) => o.dx)), -motion.PACE_AMPLITUDE_PX);
  assert.equal(Math.max(...pace.map((o) => o.dx)), motion.PACE_AMPLITUDE_PX);
  for (const kind of ["none", "hop", "pace"] as const) assert.deepEqual(motionOffset(kind, 0), { dx: 0, dy: 0 });
});
