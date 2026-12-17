// Read and validate models/<id>/model.yaml. Unknown keys are errors with the key path.
import { parse } from "yaml";
import type { Vec3 } from "./components.ts";

export type Axis = "+x" | "-x" | "+y" | "-y" | "+z" | "-z";
export type Range = [number, number];
export type Pick = "largest" | { near: Partial<Record<"x" | "y" | "z", number>> };
export interface Part { name: string; material: string; pick: Pick }
export interface Disc { center: Vec3; radius: number; segments: number }
export interface ModelConfig {
  name: string;
  source: { url: string; sha256: string; licence: string; author: string; page: string };
  units: number;
  orient: { front: Axis; up: Axis };
  keep: Partial<Record<"x" | "y" | "z", Range>>;
  parts: Part[];
  glass: Disc;
  screen: Disc;
  smooth: number;
}

type Obj = Record<string, unknown>;
const AXES = ["+x", "-x", "+y", "-y", "+z", "-z"];

function obj(v: unknown, path: string, allowed: string[]): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error(`${path}: expected a mapping`);
  for (const k of Object.keys(v)) if (!allowed.includes(k)) throw new Error(`${path}.${k}: unknown key`);
  return v as Obj;
}
function need<T>(o: Obj, key: string, path: string, f: (v: unknown, p: string) => T): T {
  if (!(key in o)) throw new Error(`${path}.${key}: missing`);
  return f(o[key], `${path}.${key}`);
}
const num = (v: unknown, p: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${p}: expected a number`);
  return v;
};
const pos = (v: unknown, p: string): number => {
  if (num(v, p) <= 0) throw new Error(`${p}: must be greater than 0`);
  return v as number;
};
const str = (v: unknown, p: string): string => {
  if (typeof v !== "string" || v === "") throw new Error(`${p}: expected a non-empty string`);
  return v;
};
const axis = (v: unknown, p: string): Axis => {
  if (typeof v !== "string" || !AXES.includes(v)) throw new Error(`${p}: expected one of ${AXES.join(" ")}`);
  return v as Axis;
};
const vec3 = (v: unknown, p: string): Vec3 => {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${p}: expected [x, y, z]`);
  return v.map((n, i) => num(n, `${p}[${i}]`)) as Vec3;
};
const range = (v: unknown, p: string): Range => {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${p}: expected [min, max]`);
  const r = v.map((n, i) => num(n, `${p}[${i}]`)) as Range;
  if (r[0] >= r[1]) throw new Error(`${p}: min must be below max`);
  return r;
};

function disc(v: unknown, p: string, segments: boolean): Disc {
  const o = obj(v, p, segments ? ["center", "radius", "segments"] : ["center", "radius"]);
  const seg = o.segments === undefined ? 64 : num(o.segments, `${p}.segments`);
  if (!Number.isInteger(seg) || seg < 8) throw new Error(`${p}.segments: expected an integer of 8 or more`);
  return { center: need(o, "center", p, vec3), radius: need(o, "radius", p, pos), segments: seg };
}

function pick(v: unknown, p: string): Pick {
  if (v === "largest") return "largest";
  const o = obj(v, p, ["near"]);
  const near = obj(o.near, `${p}.near`, ["x", "y", "z"]);
  if (Object.keys(near).length === 0) throw new Error(`${p}.near: give at least one of x, y, z`);
  const out: Partial<Record<"x" | "y" | "z", number>> = {};
  for (const k of ["x", "y", "z"] as const) if (k in near) out[k] = num(near[k], `${p}.near.${k}`);
  return { near: out };
}

export function parseModelConfig(text: string): ModelConfig {
  const o = obj(parse(text), "model", ["name", "source", "units", "orient", "keep", "parts", "glass", "screen", "smooth"]);
  const source = need(o, "source", "model", (v, p) => {
    const s = obj(v, p, ["url", "sha256", "licence", "author", "page"]);
    const sha256 = need(s, "sha256", p, str);
    if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`${p}.sha256: expected 64 lowercase hex digits`);
    return { url: need(s, "url", p, str), sha256, licence: need(s, "licence", p, str),
      author: need(s, "author", p, str), page: need(s, "page", p, str) };
  });
  const orient = need(o, "orient", "model", (v, p) => {
    const a = obj(v, p, ["front", "up"]);
    const r = { front: need(a, "front", p, axis), up: need(a, "up", p, axis) };
    if (r.front[1] === r.up[1]) throw new Error(`${p}: front and up must use different axes`);
    return r;
  });
  const keep = need(o, "keep", "model", (v, p) => {
    const k = obj(v, p, ["x", "y", "z"]);
    const out: ModelConfig["keep"] = {};
    for (const a of ["x", "y", "z"] as const) if (a in k) out[a] = range(k[a], `${p}.${a}`);
    return out;
  });
  const parts = need(o, "parts", "model", (v, p) => {
    if (!Array.isArray(v) || v.length === 0) throw new Error(`${p}: expected a non-empty list`);
    return v.map((item, i): Part => {
      const q = `${p}[${i}]`;
      const e = obj(item, q, ["name", "material", "pick"]);
      return { name: need(e, "name", q, str), material: need(e, "material", q, str), pick: need(e, "pick", q, pick) };
    });
  });
  const names = parts.map((x) => x.name);
  for (const n of [...names, "glass", "screen"]) {
    if (names.concat("glass", "screen").filter((m) => m === n).length > 1) throw new Error(`model.parts: duplicate node name "${n}"`);
  }
  const smooth = need(o, "smooth", "model", num);
  if (smooth < 0 || smooth > 180) throw new Error("model.smooth: expected degrees from 0 to 180");
  return { name: need(o, "name", "model", str), source, units: need(o, "units", "model", pos), orient, keep, parts,
    glass: need(o, "glass", "model", (v, p) => disc(v, p, false)),
    screen: need(o, "screen", "model", (v, p) => disc(v, p, true)), smooth };
}
