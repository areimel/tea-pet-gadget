/** Which pictures a preview needs, read from the parsed YAML. Tolerates half-edited documents. */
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

const map = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const name = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** The notice's own font description (theme.yaml layout.notice.font), or null. */
export const noticeFontName = (theme: unknown): string | null => name(map(map(map(theme)["layout"])["notice"])["font"]);

export function artFiles(theme: unknown, font: unknown, noticeFont: unknown, pet: unknown): ArtFiles {
  const sprites = Object.entries(map(map(theme)["sprites"])).flatMap(([key, value]) => {
    const file = name(map(value)["file"]);
    return file ? [[key, file] as const] : [];
  });
  const sheet = name(map(font)["sheet"]);
  return {
    font: sheet,
    noticeFont: noticeFontName(theme) ? name(map(noticeFont)["sheet"]) : sheet,
    themeSprites: Object.fromEntries(sprites),
    petSheet: name(map(map(pet)["sprite"])["sheet"]),
    background: name(map(pet)["background"]),
  };
}
