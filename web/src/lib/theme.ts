import { resolve } from "node:path";
import { parse } from "yaml";
import { readPet, readRepoFile, REPO_ROOT, SITE_PET } from "./device";
import type { ElementSpec, FontSpec, ScreenSpec, TextStyleSpec } from "./screen/types";

/**
 * The active UI theme, read at build time from ui/themes/<id>/ (the same files
 * the firmware build compiles). The site copies no position, colour or font
 * metric by hand. The Python build is the validator; this only checks shape.
 */

/** The firmware canvas edge. Fixed by the hardware (docs/rendering.md). */
export const CANVAS_SIZE = 234;
/** Where sync-device-assets.ts puts the art, relative to the site base. */
export const ART_DIR = "device";
export const FONT_FILE = "font.png";

const ALIGNS = ["left", "center", "right"] as const;

function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

/** `ui.theme` from config.yaml; sprout when it is absent. */
export function activeThemeId(root: string = REPO_ROOT): string {
  const id = (parse(readRepoFile("config.yaml", root)) as any)?.ui?.theme;
  return typeof id === "string" ? id : "sprout";
}

/** Path of a file in the theme's folder, relative to the repository root. */
export const themeFile = (id: string, name: string) => `ui/themes/${id}/${name}`;

export function parseFont(text: string, file = "font.yaml"): FontSpec {
  const f = parse(text) as any;
  const pair = (v: unknown, key: string): [number, number] =>
    Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) ? [v[0], v[1]] : fail(file, `bad ${key}`);
  if (!Array.isArray(f?.rows) || !f.rows.every((r: unknown) => typeof r === "string")) fail(file, "bad rows");
  const ink = Array.isArray(f.ink) && f.ink.length === 3 ? f.ink : [0, 0, 0];
  return {
    cell: pair(f.cell, "cell"),
    origin: pair(f.origin, "origin"),
    pitch: pair(f.pitch, "pitch"),
    spacing: 1,
    rows: f.rows,
    ink: "#" + ink.map((c: number) => c.toString(16).padStart(2, "0")).join(""),
  };
}

export function parseScreen(
  themeText: string,
  screen: string,
  petScale: number,
  file = "theme.yaml",
): Pick<ScreenSpec, "background" | "elements"> {
  const theme = parse(themeText) as any;
  const colors: Record<string, string> = theme?.colors ?? {};
  const color = (name: string, where: string) => colors[name] ?? fail(file, `${where}: unknown colour ${name}`);
  const def = theme?.screens?.[screen] ?? fail(file, `no screen ${screen}`);
  const style = (name: string, where: string): TextStyleSpec => {
    const s = theme.styles?.[name] ?? fail(file, `${where}: unknown style ${name}`);
    return {
      color: color(s.color, where),
      outline: s.outline ? color(s.outline, where) : null,
      scale: s.scale ?? 1,
    };
  };
  const elements: ElementSpec[] = [];
  for (const [i, el] of (def.elements ?? []).entries()) {
    const where = `screens.${screen}.elements[${i}]`;
    if (el.type === "text") {
      const align = el.align ?? "left";
      if (!ALIGNS.includes(align)) fail(file, `${where}.align`);
      const literal = typeof el.text === "string" ? el.text : null;
      elements.push({
        type: "text",
        at: el.at,
        align,
        style: style(el.style, where),
        text: literal,
        bind: literal === null ? el.bind : null,
        chars: literal?.length ?? el.chars,
      });
    } else if (el.type === "pet") {
      elements.push({ type: "pet", at: el.at, scale: el.scale ?? petScale });
    }
    // buttons and sprites are menu furniture; the site shows no screen that has them
  }
  const bg = def.background;
  return { background: bg === "pet" ? "pet" : color(bg, `screens.${screen}.background`), elements };
}

/** One screen of the active theme with the pet and font it needs. */
export function readScreen(screen: string, root: string = REPO_ROOT, petId: string = SITE_PET): ScreenSpec {
  const theme = activeThemeId(root);
  const pet = readPet(petId, root);
  const petScale = (parse(readRepoFile(`pets/${petId}/pet.yaml`, root)) as any).sprite?.scale ?? 1;
  const font = parseFont(readRepoFile(themeFile(theme, "font.yaml"), root));
  const { background, elements } = parseScreen(readRepoFile(themeFile(theme, "theme.yaml"), root), screen, petScale);
  return {
    theme,
    screen,
    size: CANVAS_SIZE,
    background,
    elements,
    font,
    pet: { frame: pet.frame, columns: pet.grid.columns, animations: pet.animations, states: pet.states },
    art: {
      background: `${ART_DIR}/background.png`,
      sprites: `${ART_DIR}/sprites.png`,
      font: `${ART_DIR}/${FONT_FILE}`,
    },
  };
}

/** The theme's font sheet, for the sync script. */
export const fontSheetPath = (root: string = REPO_ROOT) =>
  resolve(root, themeFile(activeThemeId(root), readFontSheetName(root)));

function readFontSheetName(root: string): string {
  const sheet = (parse(readRepoFile(themeFile(activeThemeId(root), "font.yaml"), root)) as any)?.sheet;
  return typeof sheet === "string" ? sheet : FONT_FILE;
}
