// What went into a firmware, and how the content differs from it now. No electron import.
import { readFile } from "node:fs/promises";
import type { Baseline, ContentId } from "../../../shared/ipc/content";
import { getIn } from "../../../shared/yaml";
import { DOCUMENT, itemOfPath, kindOf, slugOf } from "./contentRules";
import { type ContentStore, type ItemFiles, effectiveFiles, groupItems, resolveActive } from "./contentStore";
import { CONFIG_FILE } from "./overlay";
import type { SourceInfo } from "./source";
import { insideRoot, sha256, walkFiles } from "./sourceFs";

export interface BuildContent {
  teas: string;                                                  // the teas.yaml text
  pet: string | null;                                            // folder names
  theme: string | null;
  hashes: { pet: string | null; theme: string | null; title: string | null };
  source: SourceInfo;                                            // the bundled firmware source it came from
}

type Files = [name: string, bytes: Uint8Array][];

const hashFiles = (files: Files): string | null => (files.length === 0 ? null
  : sha256([...files].sort(([a], [b]) => a.localeCompare(b)).map(([name, bytes]) => `${name}\n${sha256(bytes)}`).join("\n")));

/** `files`: the files of one item, by id, wherever they are read from. */
async function contentOf(
  pet: string | null, theme: string | null, teas: string, source: SourceInfo, files: (id: ContentId) => Promise<Files>,
): Promise<BuildContent> {
  const hash = async (id: ContentId | null) => (id ? hashFiles(await files(id)) : null);
  return {
    teas, pet, theme, source,
    hashes: { pet: await hash(pet ? `pet:${pet}` : null), theme: await hash(theme ? `theme:${theme}` : null), title: await hash("title") },
  };
}

/** What a build tree holds: it has one pet, and config.yaml names the theme. */
export async function captureTree(tree: string, source: SourceInfo): Promise<BuildContent> {
  const paths = await walkFiles(tree, [".pio"]);
  const read = (path: string): Promise<Buffer> => readFile(insideRoot(tree, path));
  const petDoc = paths.map(itemOfPath).find((f) => f?.id.startsWith("pet:") && f.name === DOCUMENT.pet);
  const theme = getIn(String(await read(CONFIG_FILE)), ["ui", "theme"]);
  return contentOf(petDoc ? slugOf(petDoc.id) : null, typeof theme === "string" ? theme : null, String(await read(DOCUMENT.teas)), source,
    async (id) => Promise.all(paths.flatMap((path) => {
      const found = itemOfPath(path);
      return found?.id === id ? [read(path).then((bytes): Files[number] => [found.name, bytes])] : [];
    })));
}

const itemFiles = (store: ContentStore, items: Map<ContentId, ItemFiles>) => async (id: ContentId): Promise<Files> => {
  const item = items.get(id);
  if (!item) return [];
  return Promise.all(effectiveFiles(id, item).map(async (f): Promise<Files[number]> => [f.name, await store.readEffective(f)]));
};

/** The content as the app ships it, with no change of the user's. */
export function stockContent(store: ContentStore, source: SourceInfo): Promise<BuildContent> {
  return store.locked(async () => {
    const { sourceFiles } = await store.snapshot();
    const items = groupItems(sourceFiles, []);
    const pet = resolveActive("pet", items, null, null);
    const theme = resolveActive("theme", items, null, await store.stockTheme(sourceFiles));
    return contentOf(pet, theme, String(await store.readSource(DOCUMENT.teas)), source, itemFiles(store, items));
  });
}

/** What a build made now would hold. */
export function currentContent(store: ContentStore, source: SourceInfo): Promise<BuildContent> {
  return store.locked(async () => {
    const { items, activePet, activeTheme } = await store.snapshot();
    const teas = (await store.document("teas")).text;
    return contentOf(activePet, activeTheme, teas, source, itemFiles(store, items));
  });
}

const idOf = (kind: "pet" | "theme", slug: string | null): ContentId | null => (slug ? `${kind}:${slug}` : null);

/** `installed` null: the baseline is the stock content. */
export function compareBaseline(
  installed: { version: string; installedAt: number; content: BuildContent; contentKnown: boolean } | null,
  stock: BuildContent, now: BuildContent,
): Baseline {
  const contentKnown = installed?.contentKnown ?? true;
  const base = installed?.content ?? stock;
  const changedItems: ContentId[] = [];
  for (const id of [idOf("pet", now.pet), idOf("theme", now.theme), "title" as const]) {
    if (!id) continue;
    const kind = kindOf(id) as "pet" | "theme" | "title";
    const other = kind !== "title" && base[kind] !== now[kind];
    if (other || base.hashes[kind] !== now.hashes[kind]) changedItems.push(id);
  }
  return {
    from: installed ? "installed" : "stock",
    version: installed?.version ?? null,
    installedAt: installed?.installedAt ?? null,
    teas: base.teas,
    pet: idOf("pet", base.pet),
    theme: idOf("theme", base.theme),
    changedItems,
    sourceChanged: installed !== null
      && (!contentKnown || base.source.version !== now.source.version || base.source.commit !== now.source.commit),
    contentKnown,
  };
}

/** A saved BuildContent, or null when it is not one. */
export function healContent(x: unknown): BuildContent | null {
  const o = (x ?? {}) as Partial<BuildContent>;
  const name = (v: unknown): v is string | null => v === null || typeof v === "string";
  const { teas, pet, theme, hashes, source } = o;
  if (typeof teas !== "string" || !name(pet) || !name(theme) || !hashes || !source) return null;
  if (![hashes.pet, hashes.theme, hashes.title].every(name)) return null;
  if (typeof source.version !== "string" || typeof source.commit !== "string") return null;
  return { teas, pet, theme, hashes, source };
}
