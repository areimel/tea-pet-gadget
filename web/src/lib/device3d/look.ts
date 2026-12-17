/**
 * The single source of the 3D device's look, as plain data. The scene modules
 * read it and the /three-js-test page prints it, so a change here shows up in
 * both. Colours are the M5Stack product photo's; the key colours are the real
 * plastic's, not the site's palette. Lengths are metres, angles degrees.
 */

export const SLOTS = ["body", "key-a", "key-b", "power", "glass", "screen"] as const;
export type Slot = (typeof SLOTS)[number];

export interface MaterialLook {
  /** What the part is, in a few words, for the test page. */
  note: string;
  color: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  opacity: number;
  /** How strongly the environment lights this part. */
  envMapIntensity: number;
  /** Strength of the generated roughness and bump noise (body only; 0 = off). */
  grain?: number;
}

export const materials: Record<Slot, MaterialLook> = {
  body: {
    note: "Matte black plastic with a faint satin texture.",
    color: "#1c1c1f",
    roughness: 0.6,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1,
    envMapIntensity: 1,
    grain: 0.12,
  },
  "key-a": {
    note: "Key A: yellow-orange injection-moulded plastic.",
    color: "#f2b01e",
    roughness: 0.35,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    opacity: 1,
    envMapIntensity: 0.7,
  },
  "key-b": {
    note: "Key B: blue injection-moulded plastic.",
    color: "#2b7fd4",
    roughness: 0.35,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    opacity: 1,
    envMapIntensity: 0.7,
  },
  power: {
    note: "Power button: red injection-moulded plastic.",
    color: "#e2392c",
    roughness: 0.35,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    opacity: 1,
    envMapIntensity: 0.7,
  },
  glass: {
    note: "Glossy black cover glass, flush with the rim. See-through so the screen shows, reflective so the room does.",
    color: "#050507",
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    opacity: 0.3,
    envMapIntensity: 2.5,
  },
  screen: {
    note: "The firmware canvas as an unlit texture: exact pixel colours, nearest filtering, no tone mapping.",
    color: "#ffffff",
    roughness: 1,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1,
    envMapIntensity: 0,
  },
};

export interface LightLook {
  note: string;
  color: string;
  intensity: number;
  /** Position relative to the device; the light points at the origin. */
  position: [number, number, number];
}

export const lighting = {
  /** PMREM of three's RoomEnvironment, for reflections and soft fill. */
  environment: { source: "RoomEnvironment", intensity: 0.55, blur: 0.02 },
  key: {
    note: "Warm key light from the upper left.",
    color: "#ffe3bd",
    intensity: 1.5,
    position: [-0.14, 0.16, 0.2],
  } satisfies LightLook,
  rim: {
    note: "Cool rim light from the back right, in the site's --sky tones.",
    color: "#9fcfe6",
    intensity: 2.0,
    position: [0.16, 0.05, -0.14],
  } satisfies LightLook,
  /** A soft pool of shadow under the device: a radial gradient on a plane. */
  shadow: { y: -0.031, size: 0.065, opacity: 0.35, color: "#000000" },
  toneMapping: "AgX" as const,
  exposure: 0.95,
};

export interface CameraPreset {
  note: string;
  yaw: number;
  pitch: number;
  /** Camera distance in metres. */
  distance: number;
}

export type ViewName = "hero" | "front" | "side" | "back" | "small";

export const camera = { fov: 28, near: 0.02, far: 1 };

export const views: Record<ViewName, CameraPreset> = {
  hero: { note: "Three-quarter view from the left, a little from above.", yaw: -20, pitch: 8, distance: 0.15 },
  front: { note: "Straight on, for reading the screen.", yaw: 0, pitch: 0, distance: 0.14 },
  side: { note: "From the right, to see the keys on the edge.", yaw: 72, pitch: 6, distance: 0.15 },
  back: { note: "From behind.", yaw: 180, pitch: 6, distance: 0.15 },
  small: { note: "Close and nearly front-on, for the small viewer.", yaw: -14, pitch: 6, distance: 0.138 },
};

export const VIEW_NAMES = Object.keys(views) as ViewName[];

/** Motion: the entrance, the idle sway, the drag limits and the spring back. */
export const motion = {
  entrance: { fromYaw: -60, ms: 1200 },
  sway: { yaw: 3.5, pitch: 1.5, periodS: 7 },
  drag: { maxYaw: 70, maxPitch: 25, degPerPx: 0.4, keyDegPerS: 90 },
  /** Seconds for the pose to cover half the distance back to its target. */
  halfLifeS: { settle: 0.12, release: 0.22, view: 0.18 },
};

/** The screen texture: canvas pixels per firmware pixel and the steep tick. */
export const screen = { scale: 2, tickMs: 1000 };

/** The most the renderer's pixel ratio may be. */
export const MAX_PIXEL_RATIO = 2;
