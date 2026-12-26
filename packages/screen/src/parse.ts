import { parseElement } from "./parse-elements";
import { parseFont } from "./parse-font";
import { fail, isObj, num, obj, point, str, type Obj } from "./parse-values";
import type { GlobalLayoutSpec, ScreenContent, SpriteSpec, TextStyleSpec, ThemeSpec } from "./types";

/** A parsed theme.yaml turned into specs. */

export interface ParseOptions {
  /** Scale of a pet element that names none: the pet's own (pet.yaml sprite.scale). */
  petScale: number;
  /** Named in error messages. */
  file?: string;
}

/** Colour and style lookups over a parsed theme.yaml. */
function readers(theme: Obj, file: string) {
  const colors = obj(theme["colors"]);
  const color = (name: unknown, where: string): string => {
    const value = colors[String(name)];
    return typeof value === "string" ? value : fail(file, `${where}: unknown colour ${String(name)}`);
  };
  const style = (name: unknown, where: string): TextStyleSpec => {
    const s = obj(theme["styles"])[String(name)];
    if (!isObj(s)) return fail(file, `${where}: unknown style ${String(name)}`);
    return {
      color: color(s["color"], where),
      outline: s["outline"] ? color(s["outline"], where) : null,
      scale: num(s["scale"] ?? 1, `${where}: scale`, file),
    };
  };
  return { color, style };
}

/** The `layout` block every screen shares. */
export function parseLayout(data: unknown, file = "theme.yaml"): GlobalLayoutSpec {
  const theme = obj(data);
  const { style } = readers(theme, file);
  const block = (v: unknown, message: string): Obj => (isObj(v) ? v : fail(file, message));
  const l = block(theme["layout"], "no layout");
  const b = block(l["buttons"], "layout.buttons missing");
  const n = block(l["notice"], "layout.notice missing");
  const key = (k: "a" | "b") => {
    const where = `layout.buttons.${k}`;
    const label = block(b[k], `${where} missing`);
    return { angle: num(label["angle"], `${where}.angle`, file), style: style(label["style"], where) };
  };
  return {
    buttons: {
      radius: num(b["radius"], "layout.buttons.radius", file),
      chars: num(b["chars"], "layout.buttons.chars", file),
      a: key("a"),
      b: key("b"),
    },
    notice: {
      at: point(n["at"], "layout.notice.at", file),
      lineHeight: num(n["line_height"], "layout.notice.line_height", file),
      chars: num(n["chars"], "layout.notice.chars", file),
      style: style(n["style"], "layout.notice"),
      font: typeof n["font"] === "string" ? n["font"] : null,
    },
  };
}

/** One screen's background and elements; element N is element N of the YAML. */
export function parseScreen(data: unknown, screen: string, options: ParseOptions): ScreenContent {
  const file = options.file ?? "theme.yaml";
  const theme = obj(data);
  const { color, style } = readers(theme, file);
  const def = obj(theme["screens"])[screen];
  if (!isObj(def)) return fail(file, `no screen ${screen}`);
  const list: unknown = def["elements"] ?? [];
  if (!Array.isArray(list)) return fail(file, `screens.${screen}.elements: not a list`);
  const context = { file, petScale: options.petScale, style };
  const background = def["background"];
  return {
    background: background === "pet" ? "pet" : color(background, `screens.${screen}.background`),
    elements: list.map((el: unknown, i) => parseElement(el, `screens.${screen}.elements[${i}]`, context)),
  };
}

function parseSprite(data: unknown, where: string, file: string): SpriteSpec {
  const s = obj(data);
  const slice: unknown = s["slice"] ?? [0, 0, 0, 0];
  if (!Array.isArray(slice) || slice.length !== 4) return fail(file, `${where}.slice: not four numbers`);
  const edge = (i: number) => num(slice[i], `${where}.slice`, file);
  return { file: str(s["file"], `${where}.file`, file), slice: [edge(0), edge(1), edge(2), edge(3)] };
}

const mapValues = <T>(data: unknown, f: (value: unknown, name: string) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(obj(data)).map(([name, value]) => [name, f(value, name)]));

/** A theme's parsed font files: font.yaml and, when the theme names one, the notice's. */
export interface ThemeFonts { font: unknown; noticeFont?: unknown }

/** The whole theme. `fonts` are the parsed font.yaml and, when layout.notice.font names
 *  one, that parsed file (see parseLayout(theme).notice.font). */
export function parseTheme(
  data: unknown,
  fonts: ThemeFonts,
  options: ParseOptions,
): ThemeSpec {
  const file = options.file ?? "theme.yaml";
  const theme = obj(data);
  const { color, style } = readers(theme, file);
  const layout = parseLayout(theme, file);
  const font = parseFont(fonts.font);
  if (layout.notice.font && fonts.noticeFont === undefined) fail(file, `${layout.notice.font} was not supplied`);
  return {
    name: str(theme["name"], "name", file),
    colors: mapValues(theme["colors"], (_, name) => color(name, `colors.${name}`)),
    styles: mapValues(theme["styles"], (_, name) => style(name, `styles.${name}`)),
    sprites: mapValues(theme["sprites"], (value, name) => parseSprite(value, `sprites.${name}`, file)),
    layout,
    screens: mapValues(theme["screens"], (_, name) => parseScreen(theme, name, options)),
    font,
    noticeFont: layout.notice.font ? parseFont(fonts.noticeFont, layout.notice.font) : font,
  };
}
