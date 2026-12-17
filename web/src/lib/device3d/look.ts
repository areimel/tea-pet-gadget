/**
 * The single source of the 3D device's look, as plain data. The scene modules
 * read it and the /three-js-test page prints it, so a change here shows up in
 * both. Colours are the M5Stack product photo's; the key colours are the real
 * plastic's, not the site's palette. Lengths are metres, angles degrees.
 */

export const SLOTS = ["body", "key-a", "key-b", "power", "glass", "screen", "mask", "interior"] as const;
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
  /** Strength of the generated bump texture (body only; 0 = off). */
  grain?: number;
  /** Index of refraction; sets the base reflectance (three's default is 1.5). */
  /** Added to what is behind it instead of covering it: a pure reflection layer. */
  additive?: boolean;
  ior?: number;
  specularIntensity?: number;
}

export const materials: Record<Slot, MaterialLook> = {
  body: {
    note: "Matte bead-blasted black plastic: a very fine satin bump, no sparkle.",
    color: "#1c1c1f",
    roughness: 0.62,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1,
    envMapIntensity: 1,
    grain: 0.012,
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
    note: "Glossy cover glass, flush with the rim. Added over the screen, so it only ever adds reflections of the room and never dims the pixels.",
    color: "#000000",
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    opacity: 1,
    additive: true,
    envMapIntensity: 0.9,
    ior: 1.6,
    specularIntensity: 1,
  },
  mask: {
    note: "The black border under the glass: an opaque matte disc just behind the screen.",
    color: "#030304",
    roughness: 0.9,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1,
    envMapIntensity: 0.1,
  },
  interior: {
    note: "The dark inside seen through the back holes: matte grey with a faint green PCB tint, no highlights.",
    color: "#1a211d",
    roughness: 1,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    opacity: 1,
    envMapIntensity: 0,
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
  environment: {
    source: "RoomEnvironment",
    intensity: 0.7,
    blur: 0.02,
    /** One soft rectangular light added to the environment, so the glass shows a window. */
    softbox: { color: "#ffffff", strength: 0.9, size: [2.5, 1.5] as [number, number], position: [4, 2, 3] as [number, number, number] },
  },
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
  /** Neutral keeps the keys' saturation; AgX washed them out. */
  toneMapping: "Neutral" as const,
  exposure: 1,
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
  hero: { note: "Three-quarter view that turns the left edge toward the camera (keys A and power), a little from above.", yaw: 26, pitch: 9, distance: 0.15 },
  front: { note: "Straight on, for reading the screen.", yaw: 0, pitch: 0, distance: 0.14 },
  side: { note: "From the right, to see the keys on the edge.", yaw: 72, pitch: 6, distance: 0.15 },
  back: { note: "From behind.", yaw: 180, pitch: 6, distance: 0.15 },
  small: { note: "Close and nearly front-on, for the small viewer.", yaw: -14, pitch: 6, distance: 0.15 },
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
