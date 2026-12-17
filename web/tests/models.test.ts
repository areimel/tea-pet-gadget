import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitComponents } from "../scripts/models/components.ts";
import { parseModelConfig } from "../scripts/models/config.ts";
import { assignParts, keepComponents } from "../scripts/models/select.ts";
import { isBinaryStl, parseStl } from "../scripts/models/stl.ts";
import { disc } from "../scripts/models/geometry.ts";
import { makeTransform } from "../scripts/models/transform.ts";

const TRI = [0, 0, 0, 1, 0, 0, 0, 1, 0];

function binaryStl(tris: number[][]): Uint8Array {
  const buf = new Uint8Array(84 + tris.length * 50);
  buf.set(new TextEncoder().encode("solid looks-ascii-but-binary"));
  const v = new DataView(buf.buffer);
  v.setUint32(80, tris.length, true);
  tris.forEach((t, i) => t.forEach((n, k) => v.setFloat32(84 + i * 50 + 12 + k * 4, n, true)));
  return buf;
}

test("binary STL parses even when the header starts with solid", () => {
  const buf = binaryStl([TRI, TRI.map((n) => n + 5)]);
  assert.ok(isBinaryStl(buf));
  const soup = parseStl(buf);
  assert.equal(soup.length, 18);
  assert.deepEqual([...soup.slice(0, 9)], TRI);
});

test("ASCII STL parses", () => {
  const text = "solid t\nfacet normal 0 0 1\n outer loop\n  vertex 0 0 0\n  vertex 1 0 0\n  vertex 0 1 0\n endloop\nendfacet\nendsolid t\n";
  assert.deepEqual([...parseStl(new TextEncoder().encode(text))], TRI);
  assert.throws(() => parseStl(new TextEncoder().encode("solid empty\nendsolid")), /no complete triangles/);
});

test("components split by shared vertices and report their boxes", () => {
  const far = TRI.map((n) => n + 10);
  const touching = [1, 0, 0, 2, 0, 0, 1, 1, 0]; // shares the vertex (1,0,0) with TRI
  const comps = splitComponents(Float32Array.from([...TRI, ...touching, ...far]));
  assert.deepEqual(comps.map((c) => c.triangles).sort(), [1, 2]);
  const big = comps.find((c) => c.triangles === 2)!;
  assert.deepEqual(big.max, [2, 1, 0]);
});

test("keep filters by box and parts pick by rule", () => {
  const comps = splitComponents(Float32Array.from([...TRI, ...TRI, ...TRI.map((n) => n + 50), ...TRI.map((n, i) => (i % 3 === 0 ? n + 5 : n))]));
  const kept = keepComponents(comps, { x: [-1, 10] });
  assert.equal(kept.length, 2);
  const parts = assignParts(kept, [
    { name: "a", material: "a", pick: { near: { x: 5 } } },
    { name: "b", material: "b", pick: "largest" },
  ]);
  assert.equal(parts[0].component.min[0], 5);
  assert.equal(parts[1].component.triangles, 2);
  assert.throws(() => assignParts(kept, [{ name: "a", material: "a", pick: "largest" }]), /not named/);
});

test("transform puts the front on +Z and up on +Y", () => {
  const t = makeTransform("+x", "+z", 1, [0, 0, 0]);
  assert.deepEqual(t.point([1, 0, 0]), [0, 0, 1]);
  assert.deepEqual(t.point([0, 0, 1]), [0, 1, 0]);
  assert.deepEqual(t.point([0, 1, 0]), [1, 0, 0]);
});

const good = readFileSync(new URL("../models/stopwatch/model.yaml", import.meta.url), "utf8");

test("the stopwatch config validates", () => {
  const cfg = parseModelConfig(good);
  assert.equal(cfg.parts.length, 4);
  assert.deepEqual(cfg.discs.map((d) => d.name), ["screen", "mask", "glass", "interior"]);
  assert.equal(cfg.discs[0].segments, 64);
  assert.equal(cfg.discs[3].facing, "back");
});

test("config errors name the key path", () => {
  assert.throws(() => parseModelConfig(good + "\nbogus: 1\n"), /model\.bogus: unknown key/);
  assert.throws(() => parseModelConfig(good.replace("units: 0.001", "units: 0")), /model\.units: must be greater than 0/);
  assert.throws(() => parseModelConfig(good.replace(/^  front: \+x$/m, "  front: +w")), /model\.orient\.front/);
  assert.throws(() => parseModelConfig(good.replace(/^  up: \+y$/m, "  up: -x")), /different axes/);
  assert.throws(() => parseModelConfig(good.replace(/^smooth:.*$/m, "")), /model\.smooth: missing/);
  assert.throws(() => parseModelConfig(good.replace("radius: 22", "radius: big")), /model\.discs\[0\]\.radius/);
  assert.throws(() => parseModelConfig(good.replace("sha256: 48b2", "sha256: zz")), /sha256/);
});

test("disc config errors name the key path", () => {
  assert.throws(() => parseModelConfig(good.replace("facing: back", "facing: up")), /model\.discs\[3\]\.facing/);
  assert.throws(() => parseModelConfig(good.replace("uv: false }\n  - { name: glass", "uv: yes }\n  - { name: glass")), /model\.discs\[1\]\.uv/);
  assert.throws(() => parseModelConfig(good.replace("name: mask", "name: glass")), /duplicate node name "glass"/);
  assert.throws(() => parseModelConfig(good.replace("name: mask", "name: body")), /duplicate node name "body"/);
  assert.throws(() => parseModelConfig(good.replace("name: mask,", "nom: mask,")), /model\.discs\[1\]\.nom: unknown key/);
  assert.throws(() => parseModelConfig(good.replace(/^discs:/m, "glass: {}\ndiscs:")), /model\.glass: unknown key/);
});

test("front discs face +Z with UVs left to right, back discs face -Z and mirror u", () => {
  const front = disc(0, 0, 0, 1, 8, "front", true);
  assert.deepEqual([...front.normals.slice(0, 3)], [0, 0, 1]);
  assert.deepEqual([...front.uvs!.slice(2, 4)], [1, 0.5]); // +X vertex is the right edge, v centred
  const back = disc(0, 0, 0, 1, 8, "back", false);
  assert.deepEqual([...back.normals.slice(0, 3)], [0, 0, -1]);
  assert.equal(back.uvs, undefined);
  // winding: front fan is counter-clockwise seen from +Z, back is clockwise
  const area = (d: ReturnType<typeof disc>) => {
    const [a, b, c] = [d.indices[0], d.indices[1], d.indices[2]].map((i) => [d.positions[i * 3], d.positions[i * 3 + 1]]);
    return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  };
  assert.ok(area(front) > 0 && area(back) < 0);
});
