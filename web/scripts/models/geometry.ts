// Geometry helpers: creased normals for a triangle soup, and the generated flat discs.
import { BufferAttribute, BufferGeometry } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export interface MeshData {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs?: Float32Array<ArrayBuffer>;
}

/** Smooth normals except across edges sharper than creaseDeg. Flat faces stay flat. */
export function creasedMesh(soup: Float32Array, creaseDeg: number): MeshData {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(soup, 3));
  const c = toCreasedNormals(g, (creaseDeg * Math.PI) / 180);
  return { positions: new Float32Array(c.getAttribute("position").array), normals: new Float32Array(c.getAttribute("normal").array) };
}

/** Flat disc in the XY plane at height z. A front disc faces +Z; a back disc faces -Z
 * (winding and normals flipped). With uv, its bounding square maps to the unit square
 * as seen from the side it faces (u left to right, v bottom to top), so a square
 * texture fills the disc with the circle inscribed. Triangle fan, indexed. */
export function disc(cx: number, cy: number, z: number, radius: number, segments: number, facing: "front" | "back", uv: boolean) {
  const sign = facing === "front" ? 1 : -1;
  const positions = [cx, cy, z];
  const uvs = [0.5, 0.5];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    positions.push(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z);
    uvs.push(0.5 + sign * Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const [b, c] = [1 + i, 1 + ((i + 1) % segments)];
    indices.push(0, sign > 0 ? b : c, sign > 0 ? c : b);
  }
  const normals = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) normals[i * 3 + 2] = sign;
  return {
    positions: new Float32Array(positions), normals, indices: new Uint16Array(indices),
    ...(uv ? { uvs: new Float32Array(uvs) } : {}),
  };
}
