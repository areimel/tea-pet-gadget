/** Reading a parsed theme.yaml. The document can hold anything: nothing here assumes a type. */
import type { ContentId, ValidationResult } from "../ipc/content";
import { formatKeyPath, type KeyPath } from "../yaml";
import { valueIn } from "./values";

export type Point = [number, number];

export const asMap = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export const keysAt = (theme: unknown, path: KeyPath): string[] => Object.keys(asMap(valueIn(theme, path)));

/** Screen ids in the file's order. */
export const screenIds = (theme: unknown): string[] => keysAt(theme, ["screens"]);
export const colourNames = (theme: unknown): string[] => keysAt(theme, ["colors"]);
export const styleNames = (theme: unknown): string[] => keysAt(theme, ["styles"]);

/** What a screen's `background` may be: the pet's picture, or one of the theme's colours. */
export const backgroundOptions = (theme: unknown): { value: string; label: string }[] => [
  { value: "pet", label: "The pet's picture" },
  ...colourNames(theme).map((c) => ({ value: c, label: `Colour: ${c}` })),
];

export function elementsOf(theme: unknown, screen: string): unknown[] {
  const list = valueIn(theme, ["screens", screen, "elements"]);
  return Array.isArray(list) ? list : [];
}

export const pointOf = (v: unknown): Point | null =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n)) ? [v[0] as number, v[1] as number] : null;

export const shown = (v: unknown): string =>
  v === undefined || v === null ? "" : Array.isArray(v) ? v.map(shown).join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);

/** Friendly names for the screens. A screen not listed here is shown under its id. */
const SCREEN_NAMES: Readonly<Record<string, string>> = {
  menu: "Start menu",
  demo: "Pet animations",
  about: "About",
  about_update: "About: updates",
  about_website: "About: website",
  about_memory: "About: memory",
  about_parts: "About: parts",
  about_health: "About: health",
  about_test: "About: self-test",
  timer_home: "Timer start",
  tea_picker: "Choose a tea",
  steeping: "Steeping",
  steep_done: "Tea ready",
  between: "Between steeps",
  session_done: "All steeps done",
  updating: "Updating",
};

export const screenName = (id: string): string => (Object.hasOwn(SCREEN_NAMES, id) ? (SCREEN_NAMES[id] as string) : id);

const TYPE_NAMES: Readonly<Record<string, string>> = { text: "Text", pet: "Pet", sprite: "Picture", button: "Button", qr: "QR code" };

export const showsPet = (theme: unknown, screen: string): boolean =>
  elementsOf(theme, screen).some((element) => asMap(element)["type"] === "pet");

/** The screens with the pet on them, in the order of `order` (the contract's screens), then the theme's own. */
export function screensWithPet(theme: unknown, order: readonly string[] = []): string[] {
  const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return screenIds(theme).filter((name) => showsPet(theme, name)).sort((a, b) => rank(a) - rank(b));
}

/** The numbers of the `layout` block that can be changed; each field's path is below its group's. */
export const LAYOUT_GROUPS: readonly { title: string; path: string[]; fields: { path: (string | number)[]; label: string; hint?: string }[] }[] = [
  { title: "Both button labels", path: ["layout", "buttons"], fields: [{ path: ["radius"], label: "Distance from centre" }] },
  ...(["a", "b"] as const).map((key) => ({
    title: `Button ${key.toUpperCase()} label`, path: ["layout", "buttons", key],
    fields: [{ path: ["angle"], label: "Angle (degrees)", hint: "Clockwise from 12 o'clock" }],
  })),
  { title: "Notice", path: ["layout", "notice"], fields: [
    { path: ["at", 0], label: "Across (centre)" },
    { path: ["at", 1], label: "Down (first line)" },
    { path: ["line_height"], label: "Line spacing" },
  ] },
];

/** One row of the element list. */
export function describeElement(element: unknown): { type: string; title: string; detail: string } {
  const el = asMap(element);
  const type = typeof el["type"] === "string" ? el["type"] : "";
  const title = Object.hasOwn(TYPE_NAMES, type) ? (TYPE_NAMES[type] as string) : type || "Unknown";
  const slot = el["bind"] === undefined ? "" : `shows ${shown(el["bind"])}`;
  const detail = el["text"] !== undefined ? `"${shown(el["text"])}"`
    : el["label"] !== undefined ? `"${shown(el["label"])}"`
    : slot || shown(el["sprite"]);
  return { type, title, detail };
}

/** The theme's pictures: sprite name to file name. */
export const spriteFiles = (theme: unknown): [string, string][] =>
  Object.entries(asMap(valueIn(theme, ["sprites"]))).flatMap(([name, sprite]) => {
    const file = asMap(sprite)["file"];
    return typeof file === "string" ? [[name, file] as [string, string]] : [];
  });

/** The checker's messages at or below `path` of this file, whether or not a field shows them. */
export function problemsUnder(result: ValidationResult | null, contentId: ContentId | null, path: KeyPath): string[] {
  const prefix = formatKeyPath(path);
  return (result?.errors ?? [])
    .filter((e) => e.contentId === contentId
      && (e.keyPath === prefix || e.keyPath.startsWith(`${prefix}.`) || e.keyPath.startsWith(`${prefix}[`)))
    .map((e) => e.message);
}
