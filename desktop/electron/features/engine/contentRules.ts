// Where each content item lives (the same relative paths in the source and in the user's folder) and what a PNG is.
// Pure: no electron, no file IO.
import { type ContentId, isContentFileName, isContentId, isContentSlug } from "../../../shared/ipc/content";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const STATE_FILE = "content.json";

export type ItemKind = "teas" | "title" | "pet" | "theme";

export const kindOf = (id: ContentId): ItemKind =>
  id === "teas" || id === "title" ? id : id.startsWith("pet:") ? "pet" : "theme";
export const slugOf = (id: ContentId): string => id.slice(id.indexOf(":") + 1);
/** A pet or theme is a folder; teas and the title cards are one file each. */
export const isFolderItem = (id: ContentId): boolean => kindOf(id) === "pet" || kindOf(id) === "theme";

export const DOCUMENT: Record<ItemKind, string> = {
  teas: "teas.yaml", title: "title-sequence.yaml", pet: "pet.yaml", theme: "theme.yaml",
};

/** "" for teas; the title's folder holds its pictures, its document sits beside it. */
export function folderOf(id: ContentId): string {
  const kind = kindOf(id);
  if (kind === "pet") return `pets/${slugOf(id)}`;
  if (kind === "theme") return `ui/themes/${slugOf(id)}`;
  return kind === "title" ? "title" : "";
}

export const documentPath = (id: ContentId): string =>
  isFolderItem(id) ? `${folderOf(id)}/${DOCUMENT[kindOf(id)]}` : DOCUMENT[kindOf(id)];

/** What a user's copy of the item occupies: the item's folder, or its one file. */
export const userRoot = (id: ContentId): string => (isFolderItem(id) ? folderOf(id) : documentPath(id));

export interface ItemPath { id: ContentId; name: string }

/** The item a relative path belongs to, or null when it is not part of any. */
export function itemOfPath(path: string): ItemPath | null {
  if (path === DOCUMENT.teas) return { id: "teas", name: path };
  if (path === DOCUMENT.title) return { id: "title", name: path };
  const parts = path.split("/");
  const name = parts.at(-1) ?? "";
  if (parts.length === 2 && parts[0] === "title") return { id: "title", name };
  const kind = parts.length === 3 && parts[0] === "pets" ? "pet" : parts.length === 4 && parts[0] === "ui" && parts[1] === "themes" ? "theme" : null;
  if (!kind) return null;
  const id = `${kind}:${parts.at(-2) ?? ""}`;
  return isContentId(id) ? { id, name } : null;
}

export { isContentFileName, isContentSlug };

export interface PngSize { width: number; height: number }

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The size from the IHDR chunk, or null when the bytes do not start like a PNG. */
export function pngSize(data: Uint8Array): PngSize | null {
  if (data.byteLength < 33 || !PNG_SIGNATURE.every((b, i) => data[i] === b)) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(8) !== 13 || String.fromCharCode(...data.subarray(12, 16)) !== "IHDR") return null;
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

export function checkPng(name: string, data: Uint8Array): PngSize {
  if (data.byteLength > MAX_IMAGE_BYTES) throw new Error(`${name} is too large`);
  const size = pngSize(data);
  if (!size) throw new Error(`${name} is not a PNG picture`);
  return size;
}

/** A picked file's name, made into one an item can hold. */
export function pngFileName(raw: string): string {
  const stem = raw.replace(/\.png$/i, "").toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 40);
  const name = `${stem || "picture"}.png`;
  return isContentFileName(name) ? name : "picture.png";
}

/** "my_pet" -> "My pet": the `name:` a duplicate starts with. */
export const nameFromSlug = (slug: string): string => {
  const words = slug.replace(/_+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
