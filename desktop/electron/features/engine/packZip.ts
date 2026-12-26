// A content pack is a zip of the user's items. Reading one treats every name and size as hostile. Pure.
import { type UnzipFileInfo, strToU8, unzipSync, zipSync } from "fflate";
import type { ContentId } from "../../../shared/ipc/content";
import { DOCUMENT, STATE_FILE, checkPng, isContentFileName, itemOfPath, kindOf, userRoot } from "./contentRules";
import { type ContentState, parseState, serializeState } from "./contentState";

export const CREDITS_FILE = "CREDITS.md";
export interface PackLimits { zipBytes: number; entries: number; entryBytes: number; totalBytes: number }
export const PACK_LIMITS: PackLimits = { zipBytes: 64 * 1024 * 1024, entries: 1000, entryBytes: 8 * 1024 * 1024, totalBytes: 96 * 1024 * 1024 };

const FOLDERS = /^(pets|ui|ui\/themes|(pets|ui\/themes)\/[a-z][a-z0-9_]{0,23})\/$/;

/** What a name in a pack is: a content file, one of the two files at the top, a folder, or refused (throws). */
export function packEntry(name: string): "file" | "state" | "credits" | "folder" {
  const refuse = (why: string): never => { throw new Error(`This pack cannot be imported: ${why} (${JSON.stringify(name.slice(0, 120))})`); };
  if (name.includes("\\") || name.startsWith("/") || /^[a-z]:/i.test(name) || name.split("/").includes("..")) refuse("it holds an unsafe file path");
  if (name === STATE_FILE) return "state";
  if (name === CREDITS_FILE) return "credits";
  if (name.endsWith("/")) return FOLDERS.test(name) ? "folder" : refuse("it holds a folder that does not belong");
  const base = name.slice(name.lastIndexOf("/") + 1);
  if (base === "config.yaml") refuse("a pack must not hold config.yaml");
  if (!itemOfPath(name) || name.startsWith("title/") || !isContentFileName(base)) refuse("it holds a file that does not belong");
  return "file";
}

export interface Pack {
  items: Map<ContentId, Map<string, Uint8Array>>;   // name -> data; a one-file item has the single name ""
  state: ContentState;
}

export function readPack(zip: Uint8Array, limits: PackLimits = PACK_LIMITS): Pack {
  if (zip.byteLength > limits.zipBytes) throw new Error("This pack is too large");
  const seen = new Set<string>();
  let total = 0;
  const declared = new Map<string, number>();
  const filter = (file: UnzipFileInfo): boolean => {
    if (seen.has(file.name)) throw new Error("This pack cannot be imported: a file is in it twice");
    seen.add(file.name);
    // A stored entry is as long as `size`, a compressed one as `originalSize`: cap whichever is larger.
    const bytes = Math.max(file.originalSize, file.compression === 0 ? file.size : 0);
    total += bytes;
    if (seen.size > limits.entries || bytes > limits.entryBytes || total > limits.totalBytes) throw new Error("This pack is too large");
    const kind = packEntry(file.name);
    if (kind === "folder" && bytes > 0) throw new Error("This pack cannot be imported: it is damaged");
    declared.set(file.name, file.originalSize);
    return kind === "file" || kind === "state";
  };
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip, { filter });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("This pack")) throw e;
    throw new Error("This file is not a content pack, or it is damaged");
  }
  const items: Pack["items"] = new Map();
  let stateText: string | null = null;
  for (const [name, data] of Object.entries(files)) {
    if (data.byteLength !== declared.get(name)) throw new Error("This pack cannot be imported: it is damaged");
    if (name === STATE_FILE) { stateText = new TextDecoder().decode(data); continue; }
    const found = itemOfPath(name);
    if (!found) continue;
    if (name.endsWith(".png")) checkPng(found.name, data);
    const item = items.get(found.id) ?? new Map<string, Uint8Array>();
    item.set(name === userRoot(found.id) ? "" : found.name, data);
    items.set(found.id, item);
  }
  for (const [id, item] of items) {
    const doc = DOCUMENT[kindOf(id)];
    if (!item.has("") && !item.has(doc)) throw new Error(`This pack cannot be imported: ${userRoot(id)} has no ${doc}`);
  }
  if (items.size === 0) throw new Error("This pack has nothing to import");
  return { items, state: parseState(stateText) };
}

/** `files`: the user's content by relative path. */
export function writePack(files: ReadonlyMap<string, Uint8Array>, state: ContentState, credits: Uint8Array): Uint8Array {
  return zipSync({
    ...Object.fromEntries(files),
    [STATE_FILE]: strToU8(serializeState(state)),
    [CREDITS_FILE]: credits,
  });
}
