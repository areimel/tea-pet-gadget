import { obj } from "./parse-values";

/** Which pictures a screen needs, read from the parsed YAML. Tolerates half-edited documents. */
export interface ArtFiles {
  /** Theme files. */
  font: string | null;
  noticeFont: string | null;
  /** Theme sprite name to file. */
  themeSprites: Record<string, string>;
  /** Pet files. */
  petSheet: string | null;
  background: string | null;
}

const name = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** The notice's own font description (theme.yaml layout.notice.font), or null. */
export const noticeFontName = (theme: unknown): string | null => name(obj(obj(obj(theme)["layout"])["notice"])["font"]);

export function artFiles(theme: unknown, font: unknown, noticeFont: unknown, pet: unknown): ArtFiles {
  const sprites = Object.entries(obj(obj(theme)["sprites"])).flatMap(([key, value]) => {
    const file = name(obj(value)["file"]);
    return file ? [[key, file] as const] : [];
  });
  const sheet = name(obj(font)["sheet"]);
  return {
    font: sheet,
    noticeFont: noticeFontName(theme) ? name(obj(noticeFont)["sheet"]) : sheet,
    themeSprites: Object.fromEntries(sprites),
    petSheet: name(obj(obj(pet)["sprite"])["sheet"]),
    background: name(obj(pet)["background"]),
  };
}
