/** The serialisable description of a firmware screen, its theme and its pet. Plain
 *  JSON. Coordinates are canvas pixels. */

/** The firmware canvas edge. Fixed by the hardware (firmware/docs/rendering.md). */
export const CANVAS_SIZE = 234;

export interface TextStyleSpec {
  /** "#rrggbb". */
  color: string;
  /** Outline colour, or null. The outline is `scale` canvas pixels wide on every side. */
  outline: string | null;
  scale: number;
}

export interface TextElementSpec {
  type: "text";
  /** Canvas pixels. x is the left edge, centre or right edge by `align`; y the top of the letters. */
  at: [number, number];
  align: "left" | "center" | "right";
  style: TextStyleSpec;
  /** A literal, or null when the text comes from the slot `bind`. */
  text: string | null;
  bind: string | null;
  /** Reserved width in characters (a literal's length, or the theme's `chars`). */
  chars: number;
}

export interface PetElementSpec {
  type: "pet";
  /** Bottom-centre of the pet, canvas pixels. */
  at: [number, number];
  /** Canvas pixels per sprite pixel (the element's, else the pet's own). */
  scale: number;
}

export interface SpriteElementSpec {
  type: "sprite";
  /** Top-left. */
  at: [number, number];
  /** Key into the theme's sprites. */
  sprite: string;
  scale: number;
}

export interface ButtonElementSpec {
  type: "button";
  /** Top-left. */
  at: [number, number];
  size: [number, number];
  label: string;
  style: TextStyleSpec;
  /** Keys into the theme's sprites: normal and focused look. */
  sprite: string;
  focusSprite: string;
  action: string;
}

export interface QrElementSpec {
  type: "qr";
  /** Top-left. */
  at: [number, number];
  /** Side of the square, quiet zone included. */
  size: number;
  bind: string;
}

/** One element of a screen. Its index in `elements` is its index in theme.yaml. */
export type ElementSpec = TextElementSpec | PetElementSpec | SpriteElementSpec | ButtonElementSpec | QrElementSpec;

/** A theme image; non-zero borders make it a nine-slice. */
export interface SpriteSpec {
  /** File name inside the theme folder. */
  file: string;
  /** Left, top, right, bottom border in sprite pixels. */
  slice: [number, number, number, number];
}

export type PetMotion = "none" | "hop" | "pace";

export interface FontSpec {
  /** Glyph width, height. */
  cell: [number, number];
  origin: [number, number];
  pitch: [number, number];
  /** Pixels between glyphs, before scaling (the firmware's is 1). */
  spacing: number;
  /** One string per sheet row; glyph i of a row is column i. */
  rows: string[];
  /** Colour of ink pixels in the sheet, "#rrggbb"; every other pixel is background. */
  ink: string;
}

export interface PetAnimationSpec {
  frames: number[];
  fps: number;
  loop: boolean;
}

export interface PetSpec {
  frame: [number, number];
  columns: number;
  animations: Record<string, PetAnimationSpec>;
  /** Pet state (brewing, ...) to animation name. */
  states: Record<string, string>;
  /** Pet state to the movement on top of its animation; a state left out has none. */
  motions?: Record<string, PetMotion>;
}

export interface ScreenArtUrls {
  /** Relative to the site base (pass through withBase): "device/background.png" etc. */
  background: string;
  sprites: string;
  font: string;
  /** The notice's font sheet (the same as `font` when the theme names no other). */
  noticeFont: string;
  /** Theme sprite name to its PNG, for screens with sprites or buttons. */
  themeSprites?: Record<string, string>;
}

/** A label bent along the rim beside one physical button. */
export interface KeyLabelSpec {
  /** Degrees clockwise from 12 o'clock: the centre of the text. */
  angle: number;
  style: TextStyleSpec;
}

/** The layout every screen shares (theme.yaml `layout`). */
export interface GlobalLayoutSpec {
  buttons: {
    /** Baseline of the curved text, canvas pixels from the centre. */
    radius: number;
    chars: number;
    a: KeyLabelSpec;
    b: KeyLabelSpec;
  };
  notice: {
    /** Centre x and top y of the first line, canvas pixels. */
    at: [number, number];
    lineHeight: number;
    chars: number;
    style: TextStyleSpec;
    /** Description file of the notice's own font in the theme folder, or null for font.yaml. */
    font: string | null;
  };
}

/** What the buttons do on the screen: A's click label, B's (empty: none) and up to two notice lines. */
export interface ScreenHints {
  a: string;
  b: string;
  notice: string[];
}

/** What one screen shows. */
export interface ScreenContent {
  /** "pet" = the pet's background image, else "#rrggbb". */
  background: "pet" | string;
  elements: ElementSpec[];
}

/** A whole theme.yaml with its fonts. */
export interface ThemeSpec {
  name: string;
  /** Colour name to "#rrggbb". */
  colors: Record<string, string>;
  styles: Record<string, TextStyleSpec>;
  sprites: Record<string, SpriteSpec>;
  layout: GlobalLayoutSpec;
  /** Screen name to its content, in the file's order. */
  screens: Record<string, ScreenContent>;
  font: FontSpec;
  noticeFont: FontSpec;
}

/** Everything the renderer needs to draw one screen. */
export interface RenderSpec extends ScreenContent {
  /** The firmware canvas edge in pixels. */
  size: number;
  layout: GlobalLayoutSpec;
  font: FontSpec;
  noticeFont: FontSpec;
  pet: PetSpec;
  /** The theme's sprites; may be left out when no element uses one. */
  sprites?: Record<string, SpriteSpec>;
}

export interface ScreenSpec extends RenderSpec {
  theme: string;
  screen: string;
  art: ScreenArtUrls;
}
