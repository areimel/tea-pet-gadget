import { resolve } from "node:path";
import { parse } from "yaml";
import { readPet, readRepoFile, REPO_ROOT, SITE_PET } from "./device";
import type { ElementSpec, FontSpec, GlobalLayoutSpec, ScreenSpec, TextStyleSpec } from "./screen/types";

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
export const NOTICE_FONT_FILE = "font_notice.png";
const FONT_YAML = "font.yaml";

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

export function parseFont(text: string, file = FONT_YAML): FontSpec {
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

/** Colour and style lookups over a parsed theme.yaml. */
function readers(theme: any, file: string) {
  const colors: Record<string, string> = theme?.colors ?? {};
  const color = (name: string, where: string) => colors[name] ?? fail(file, `${where}: unknown colour ${name}`);
  const style = (name: string, where: string): TextStyleSpec => {
    const s = theme.styles?.[name] ?? fail(file, `${where}: unknown style ${name}`);
    return {
      color: color(s.color, where),
      outline: s.outline ? color(s.outline, where) : null,
      scale: s.scale ?? 1,
    };
  };
  return { color, style };
}

const point = (v: unknown, where: string, file: string): [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [v[0], v[1]] : fail(file, `${where}: bad point`);

const num = (v: unknown, where: string, file: string): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fail(file, `${where}: not a number`);

/** The `layout` block every screen shares. */
export function parseLayout(themeText: string, file = "theme.yaml"): GlobalLayoutSpec {
  const theme = parse(themeText) as any;
  const { style } = readers(theme, file);
  const l = theme?.layout ?? fail(file, "no layout");
  const b = l.buttons ?? fail(file, "layout.buttons missing");
  const n = l.notice ?? fail(file, "layout.notice missing");
  const key = (k: "a" | "b") => {
    const where = `layout.buttons.${k}`;
    if (!b[k]) fail(file, `${where} missing`);
    return { angle: num(b[k].angle, `${where}.angle`, file), style: style(b[k].style, where) };
  };
  return {
    buttons: {
      radius: num(b.radius, "layout.buttons.radius", file),
      chars: num(b.chars, "layout.buttons.chars", file),
      a: key("a"),
      b: key("b"),
    },
    notice: {
      at: point(n.at, "layout.notice.at", file),
      lineHeight: num(n.line_height, "layout.notice.line_height", file),
      chars: num(n.chars, "layout.notice.chars", file),
      style: style(n.style, "layout.notice"),
      font: typeof n.font === "string" ? n.font : null,
    },
  };
}

export function parseScreen(
  themeText: string,
  screen: string,
  petScale: number,
  file = "theme.yaml",
): Pick<ScreenSpec, "background" | "elements"> {
  const theme = parse(themeText) as any;
  const { color, style } = readers(theme, file);
  const def = theme?.screens?.[screen] ?? fail(file, `no screen ${screen}`);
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
  const font = (file: string) => parseFont(readRepoFile(themeFile(theme, file), root), file);
  const themeText = readRepoFile(themeFile(theme, "theme.yaml"), root);
  const { background, elements } = parseScreen(themeText, screen, petScale);
  const layout = parseLayout(themeText);
  return {
    theme,
    screen,
    size: CANVAS_SIZE,
    background,
    elements,
    layout,
    font: font(FONT_YAML),
    noticeFont: font(layout.notice.font ?? FONT_YAML),
    pet: { frame: pet.frame, columns: pet.grid.columns, animations: pet.animations, states: pet.states },
    art: {
      background: `${ART_DIR}/background.png`,
      sprites: `${ART_DIR}/sprites.png`,
      font: `${ART_DIR}/${FONT_FILE}`,
      noticeFont: `${ART_DIR}/${NOTICE_FONT_FILE}`,
    },
  };
}

/** The theme's font sheets, for the sync script. */
export function fontSheetPaths(root: string = REPO_ROOT): { font: string; notice: string } {
  const theme = activeThemeId(root);
  const sheet = (file: string) => {
    const name = (parse(readRepoFile(themeFile(theme, file), root)) as any)?.sheet;
    return resolve(root, themeFile(theme, typeof name === "string" ? name : fail(file, "no sheet")));
  };
  const { notice } = parseLayout(readRepoFile(themeFile(theme, "theme.yaml"), root));
  return { font: sheet(FONT_YAML), notice: sheet(notice.font ?? FONT_YAML) };
}
