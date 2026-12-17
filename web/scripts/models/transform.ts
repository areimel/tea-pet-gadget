// Orientation, scale and centring from source coordinates to output (metres, front +Z, up +Y).
import type { Vec3 } from "./components.ts";
import type { Axis } from "./config.ts";

const UNIT: Record<string, Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const vec = (a: Axis): Vec3 => UNIT[a[1]].map((v) => v * (a[0] === "-" ? -1 : 1)) as Vec3;
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export interface Transform { point(p: Vec3): Vec3 }

/** Rows of a proper rotation: output X = up x front, Y = up, Z = front. */
export function makeTransform(front: Axis, up: Axis, units: number, centre: Vec3): Transform {
  const f = vec(front), u = vec(up), r = cross(u, f);
  return {
    point: (p) => {
      const q: Vec3 = [(p[0] - centre[0]) * units, (p[1] - centre[1]) * units, (p[2] - centre[2]) * units];
      return [dot(r, q), dot(u, q), dot(f, q)];
    },
  };
}

export function applyToSoup(soup: Float32Array, t: Transform): Float32Array {
  const out = new Float32Array(soup.length);
  for (let i = 0; i < soup.length; i += 3) out.set(t.point([soup[i], soup[i + 1], soup[i + 2]]), i);
  return out;
}
