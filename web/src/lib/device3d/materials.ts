import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NearestFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type Material,
} from "three";
import { materials, type MaterialLook, type Slot } from "./look";

/** A small tiling noise for the body's roughness and bump. Cheap: 128 x 128 bytes. */
export function grainTexture(size = 128): DataTexture {
  const data = new Uint8Array(size * size * 4);
  let seed = 12345;
  for (let i = 0; i < size * size; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 128 + ((seed >>> 24) - 128) * 0.9;
    data.set([v, v, v, 255], i * 4);
  }
  const tex = new DataTexture(data, size, size, RGBAFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.repeat.set(5, 5);
  tex.needsUpdate = true;
  return tex;
}

/** The screen's texture: the canvas, exact colours, hard pixels. */
export function screenTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function physical(look: MaterialLook, grain: DataTexture | null): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    color: look.color,
    roughness: look.roughness,
    metalness: look.metalness,
    clearcoat: look.clearcoat,
    clearcoatRoughness: look.clearcoatRoughness,
    envMapIntensity: look.envMapIntensity,
    transparent: look.opacity < 1,
    opacity: look.opacity,
  });
  if (look.grain && grain) {
    m.roughnessMap = grain;
    m.bumpMap = grain;
    m.bumpScale = look.grain * 0.08;
  }
  return m;
}

export interface MaterialSet {
  make(slot: Slot): Material;
  dispose(): void;
}

/** One material per slot from look.ts, plus the textures they own. */
export function createMaterials(screen: CanvasTexture): MaterialSet {
  const grain = grainTexture();
  const made: Material[] = [];
  const make = (slot: Slot): Material => {
    const look = materials[slot];
    let m: Material;
    if (slot === "screen") {
      m = new MeshBasicMaterial({ map: screen, toneMapped: false });
    } else {
      const p = physical(look, grain);
      if (slot === "glass") {
        p.depthWrite = false;
      }
      m = p;
    }
    m.name = slot;
    made.push(m);
    return m;
  };
  return {
    make,
    dispose() {
      for (const m of made) m.dispose();
      grain.dispose();
      screen.dispose();
    },
  };
}

