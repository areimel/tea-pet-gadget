// Geometry helpers: creased normals for a triangle soup, and the generated flat discs.
import { BufferAttribute, BufferGeometry } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export interface MeshData { positions: Float32Array; normals: Float32Array; uvs?: Float32Array }

/** Smooth normals except across edges sharper than creaseDeg. Flat faces stay flat. */
export function creasedMesh(soup: Float32Array, creaseDeg: number): MeshData {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(soup, 3));
  const c = toCreasedNormals(g, (creaseDeg * Math.PI) / 180);
  return { positions: c.getAttribute("position").array as Float32Array, normals: c.getAttribute("normal").array as Float32Array };
}

/** Flat disc in the XY plane at height z, facing +Z. UVs map its bounding square to
 * the unit square (u left to right, v bottom to top), so a square texture fills the
 * disc with the circle inscribed. Triangle fan, indexed. */
export function disc(cx: number, cy: number, z: number, radius: number, segments: number) {
  const positions = [cx, cy, z];
  const uvs = [0.5, 0.5];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    positions.push(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z);
    uvs.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments));
  const normals = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) normals[i * 3 + 2] = 1;
  return { positions: new Float32Array(positions), normals, uvs: new Float32Array(uvs), indices: new Uint16Array(indices) };
}
