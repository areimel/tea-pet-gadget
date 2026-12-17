import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  type Group,
  type Material,
  type Mesh,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Slot } from "./look";

/** One GLB fetch and parse per URL, shared by every viewer on the page. */
const loads = new Map<string, Promise<Group>>();

export function loadModel(url: string): Promise<Group> {
  let load = loads.get(url);
  if (!load) {
    load = new GLTFLoader().loadAsync(url).then((gltf) => gltf.scene);
    load.catch(() => loads.delete(url));
    loads.set(url, load);
  }
  return load;
}

/** A private copy of the shared scene: own nodes, shared geometry. */
export const cloneModel = (source: Group): Group => source.clone(true);

/**
 * The GLB carries no UVs (the pipeline is meant to give `screen` some, but today
 * it does not), so they are made here from the positions. A disc's local
 * positions already span -1..1, so planar u, v = (x, y) / 2 + 0.5 maps it to the
 * unit square with u left to right and v bottom to top, seen from the front.
 * The body gets box-projected UVs (by dominant normal axis) so its noise tiles.
 * A mesh that already has UVs is left alone.
 */
function planarUv(geometry: BufferGeometry): Float32BufferAttribute {
  const p = geometry.getAttribute("position") as BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / 2 + 0.5;
    uv[i * 2 + 1] = p.getY(i) / 2 + 0.5;
  }
  return new Float32BufferAttribute(uv, 2);
}

function boxUv(geometry: BufferGeometry): Float32BufferAttribute {
  const p = geometry.getAttribute("position") as BufferAttribute;
  const n = geometry.getAttribute("normal") as BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const [u, v] =
      ax >= ay && ax >= az
        ? [p.getY(i), p.getZ(i)]
        : ay >= az
          ? [p.getX(i), p.getZ(i)]
          : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / 2 + 0.5;
    uv[i * 2 + 1] = v / 2 + 0.5;
  }
  return new Float32BufferAttribute(uv, 2);
}

/** Replaces every mesh's material by slot name; returns the meshes by slot. */
export function assignMaterials(
  root: Group,
  make: (slot: Slot) => Material,
): Map<Slot, Mesh> {
  const meshes = new Map<Slot, Mesh>();
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const slot = (mesh.material as Material).name as Slot;
    if (!mesh.geometry.getAttribute("uv")) {
      // Clone first: the geometry is shared and glass and screen share one.
      mesh.geometry = mesh.geometry.clone();
      mesh.geometry.setAttribute("uv", slot === "body" ? boxUv(mesh.geometry) : planarUv(mesh.geometry));
    }
    mesh.material = make(slot);
    meshes.set(slot, mesh);
  });
  return meshes;
}
