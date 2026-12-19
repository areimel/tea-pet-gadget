/** The serialisable description of one firmware screen, read at build time from
 *  ui/themes/<id>/. Plain JSON: safe for define:vars or a data attribute. */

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

export type ElementSpec = TextElementSpec | PetElementSpec;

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
}

export interface ScreenArtUrls {
  /** Relative to the site base (pass through withBase): "device/background.png" etc. */
  background: string;
  sprites: string;
  font: string;
  /** The notice's font sheet (the same as `font` when the theme names no other). */
  noticeFont: string;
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

export interface ScreenSpec {
  theme: string;
  screen: string;
  /** The firmware canvas edge in pixels. */
  size: number;
  /** "pet" = the pet's background image, else "#rrggbb". */
  background: "pet" | string;
  elements: ElementSpec[];
  layout: GlobalLayoutSpec;
  font: FontSpec;
  noticeFont: FontSpec;
  pet: PetSpec;
  art: ScreenArtUrls;
}
