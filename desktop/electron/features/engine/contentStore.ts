// The content the editors work on: stock items from the bundled source, replaced by the user's own copies where
// there are some. Takes its two folders as arguments (no electron import). Changes are in contentEdit.ts.
import { lstat, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ContentDoc, ContentId, ContentItem } from "../../../shared/ipc/content";
import { getIn, parse } from "../../../shared/yaml";
import { DOCUMENT, STATE_FILE, documentPath, isContentFileName, isFolderItem, itemOfPath, kindOf, slugOf } from "./contentRules";
import { type ContentState, parseState } from "./contentState";
import { TXN_DIR, recoverChanges } from "./contentTxn";
import { type LockOptions, withLock } from "./processLock";
import { listSourceFiles } from "./source";
import { insideRoot, sha256, walkFiles } from "./sourceFs";

export interface ItemFiles {
  stock: Map<string, string>;               // name -> relative path
  user: Map<string, string>;
}

export interface Snapshot {
  sourceFiles: string[];
  userFiles: string[];                      // the user's content only, never content.json
  items: Map<ContentId, ItemFiles>;
  state: ContentState;
  activePet: string | null;                 // resolved: what the build uses
  activeTheme: string | null;
}

export const CONTENT_LOCK = ".lock";         // inside the content folder
export const CONTENT_WAIT_MS = 30_000;

const ORDER = { teas: 0, title: 1, pet: 2, theme: 3 } as const;
const byId = (a: ContentId, b: ContentId): number => ORDER[kindOf(a)] - ORDER[kindOf(b)] || a.localeCompare(b);

export function groupItems(sourceFiles: readonly string[], userFiles: readonly string[]): Map<ContentId, ItemFiles> {
  const all = new Map<ContentId, ItemFiles>();
  for (const [side, files] of [["stock", sourceFiles], ["user", userFiles]] as const) {
    for (const path of files) {
      const found = itemOfPath(path);
      if (!found) continue;
      const item = all.get(found.id) ?? { stock: new Map<string, string>(), user: new Map<string, string>() };
      item[side].set(found.name, path);
      all.set(found.id, item);
    }
  }
  // Only what has its document is an item.
  for (const [id, item] of all) {
    const doc = DOCUMENT[kindOf(id)];
    if (!item.stock.has(doc) && !item.user.has(doc)) all.delete(id);
  }
  return new Map([...all].sort((a, b) => byId(a[0], b[0])));
}

/** The files an item is made of now: the user's folder replaces the stock one; title pictures stay stock. */
export function effectiveFiles(id: ContentId, item: ItemFiles): { name: string; path: string; own: boolean }[] {
  const own = item.user.size > 0;
  const merged = new Map([...item.stock].map(([name, path]) => [name, { name, path, own: false }]));
  if (own && isFolderItem(id)) merged.clear();
  for (const [name, path] of item.user) merged.set(name, { name, path, own: true });
  return [...merged.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The chosen pet or theme when it exists; else `preferred`, else the first stock one, else the first. */
export function resolveActive(kind: "pet" | "theme", items: Map<ContentId, ItemFiles>, chosen: string | null, preferred: string | null): string | null {
  const slugs = [...items.keys()].filter((id) => kindOf(id) === kind);
  const has = (s: string | null): boolean => s !== null && slugs.includes(`${kind}:${s}`);
  if (has(chosen)) return chosen;
  if (has(preferred)) return preferred;
  const first = slugs.find((id) => (items.get(id)?.stock.size ?? 0) > 0) ?? slugs[0];
  return first ? slugOf(first) : null;
}

export class ContentStore {
  private queue: Promise<unknown> = Promise.resolve();
  private stockFiles: Promise<string[]> | null = null;
  private seen: string | null = null;         // the content as last announced, see contentWatch.ts
  private listeners = new Set<(items: ContentItem[]) => void>();

  constructor(readonly sourceDir: string, readonly contentDir: string, private readonly lockOptions: LockOptions & { waitMs?: number } = {}) {}

  /** Everything that reads or writes the content runs one at a time, in order, in this process and across them. */
  locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(() => withLock(join(this.contentDir, CONTENT_LOCK), async () => {
      // Every time, as another process may have been stopped half way. Holding the lock means nobody is mid-change.
      await recoverChanges(this.contentDir);
      return fn();
    }, { waitMs: CONTENT_WAIT_MS, what: "reading or saving your content", ...this.lockOptions }));
    this.queue = run.catch(() => {});
    return run;
  }

  /** Resolves once nothing is being read or written: await it before quitting. */
  async settle(): Promise<void> { await this.queue; }

  onChange(listener: (items: ContentItem[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Names, sizes and times of the user's files: cheap, and different after any change. */
  private async fingerprint(): Promise<string> {
    const parts: string[] = [];
    for (const path of await walkFiles(this.contentDir, [TXN_DIR])) {
      if (path.startsWith(CONTENT_LOCK)) continue;
      const stat = await lstat(join(this.contentDir, path)).catch(() => null);
      if (stat) parts.push(`${path} ${stat.size} ${stat.mtimeMs} ${stat.ino}`);
    }
    return parts.join("\n");
  }

  /** Call inside `locked`: takes the content as it is now for the starting point, if there is none yet. */
  async remember(): Promise<void> {
    const now = await this.fingerprint();
    this.seen ??= now;
  }

  /** Whether the content is no longer what was last announced. */
  async differs(): Promise<boolean> {
    return this.seen !== null && this.seen !== (await this.fingerprint());
  }

  /** Call inside `locked`, after a change. */
  async changed(): Promise<void> {
    this.seen = await this.fingerprint();
    if (this.listeners.size === 0) return;
    const items = await this.describe(await this.snapshot());
    for (const listener of this.listeners) listener(items);
  }

  readSource = (path: string): Promise<Buffer> => readFile(insideRoot(this.sourceDir, path));
  readUser = (path: string): Promise<Buffer> => readFile(insideRoot(this.contentDir, path));
  readEffective = (file: { path: string; own: boolean }): Promise<Buffer> => (file.own ? this.readUser(file.path) : this.readSource(file.path));

  /** Call inside `locked`. */
  async snapshot(): Promise<Snapshot> {
    this.stockFiles ??= listSourceFiles(this.sourceDir);
    const sourceFiles = await this.stockFiles.catch((e: unknown) => { this.stockFiles = null; throw e; });
    // Only known paths count, so nothing else in the folder (a config.yaml, say) can reach a build or a pack.
    const userFiles = (await walkFiles(this.contentDir, [TXN_DIR, STATE_FILE]))
      .filter((p) => itemOfPath(p) !== null && !p.startsWith("title/") && isContentFileName(p.slice(p.lastIndexOf("/") + 1)));
    const items = groupItems(sourceFiles, userFiles);
    const state = parseState(await this.readUser(STATE_FILE).then(String).catch(() => null));
    const activePet = resolveActive("pet", items, state.activePet, null);
    const activeTheme = resolveActive("theme", items, state.activeTheme, await this.stockTheme(sourceFiles));
    return { sourceFiles, userFiles, items, state, activePet, activeTheme };
  }

  /** The theme the stock config.yaml names. */
  async stockTheme(sourceFiles: readonly string[]): Promise<string | null> {
    if (!sourceFiles.includes("config.yaml")) return null;
    try {
      const theme = getIn(String(await this.readSource("config.yaml")), ["ui", "theme"]);
      return typeof theme === "string" ? theme : null;
    } catch {
      return null;
    }
  }

  /** The hash of what a first edit copies from stock. */
  async stockHash(id: ContentId, item: ItemFiles): Promise<string> {
    const files = [...item.stock].filter(([name]) => isFolderItem(id) || name === DOCUMENT[kindOf(id)]).sort(([a], [b]) => a.localeCompare(b));
    const parts: string[] = [];
    for (const [name, path] of files) parts.push(`${name}\n${sha256(await this.readSource(path))}`);
    return sha256(parts.join("\n"));
  }

  item(snapshot: Snapshot, id: ContentId): ItemFiles {
    const item = snapshot.items.get(id);
    if (!item) throw new Error("That item does not exist any more");
    return item;
  }

  private async displayName(id: ContentId, item: ItemFiles): Promise<string> {
    if (id === "teas") return "Teas";
    if (id === "title") return "Title cards";
    const file = effectiveFiles(id, item).find((f) => f.name === DOCUMENT[kindOf(id)]);
    if (file) {
      const parsed = parse(String(await this.readEffective(file)));
      const name = parsed.ok ? (parsed.value as { name?: unknown } | null)?.name : null;
      if (typeof name === "string" && name.trim()) return name;
    }
    return slugOf(id);
  }

  private async describe(snapshot: Snapshot): Promise<ContentItem[]> {
    const out: ContentItem[] = [];
    for (const [id, item] of snapshot.items) {
      const kind = kindOf(id);
      const names = effectiveFiles(id, item).map((f) => f.name).filter(isContentFileName);
      const origin = item.user.size === 0 ? "stock" : item.stock.has(DOCUMENT[kind]) ? "edited" : "added";
      const copied = snapshot.state.stockHash[id];
      out.push({
        id,
        name: await this.displayName(id, item),
        origin,
        stockChanged: origin === "edited" && copied !== undefined && copied !== (await this.stockHash(id, item)),
        active: kind === "pet" ? slugOf(id) === snapshot.activePet : kind === "theme" ? slugOf(id) === snapshot.activeTheme : true,
        document: DOCUMENT[kind],
        otherDocuments: names.filter((n) => n !== DOCUMENT[kind] && !n.endsWith(".png")),
        images: names.filter((n) => n.endsWith(".png")),
      });
    }
    return out;
  }

  list(): Promise<ContentItem[]> {
    return this.locked(async () => this.describe(await this.snapshot()));
  }

  /** The bytes of one listed file of an item. */
  private async fileBytes(id: ContentId, name: string): Promise<Buffer> {
    const snapshot = await this.snapshot();
    const file = effectiveFiles(id, this.item(snapshot, id)).find((f) => f.name === name);
    if (!file || !isContentFileName(name)) throw new Error(`There is no file called ${name} here`);
    insideRoot(file.own ? this.contentDir : this.sourceDir, file.path);
    return this.readEffective(file);
  }

  /** Call inside `locked`. */
  async document(id: ContentId): Promise<ContentDoc> {
    const text = String(await this.fileBytes(id, documentPath(id).split("/").at(-1) ?? ""));
    return { text, revision: sha256(text) };
  }

  read(id: ContentId): Promise<ContentDoc> {
    return this.locked(() => this.document(id));
  }

  readOther(id: ContentId, name: string): Promise<string> {
    return this.locked(async () => {
      if (name.endsWith(".png")) throw new Error(`${name} is not a text file`);
      return String(await this.fileBytes(id, name));
    });
  }

  readImage(id: ContentId, name: string): Promise<Uint8Array> {
    return this.locked(async () => {
      if (!name.endsWith(".png")) throw new Error(`${name} is not a picture`);
      return new Uint8Array(await this.fileBytes(id, name));
    });
  }
}
