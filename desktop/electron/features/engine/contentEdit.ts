// Every change to the user's content. Each one is all or nothing (contentTxn.ts) and announces the new list.
import type { ContentDoc, ContentId, ImageWrite } from "../../../shared/ipc/content";
import { insertKey, parse, setIn } from "../../../shared/yaml";
import {
  DOCUMENT, STATE_FILE, checkPng, documentPath, folderOf, isContentFileName, isContentSlug, isFolderItem, kindOf,
  nameFromSlug, slugOf, userRoot,
} from "./contentRules";
import { type ContentState, serializeState } from "./contentState";
import { type ContentStore, type ItemFiles, effectiveFiles } from "./contentStore";
import { type Change, applyChanges } from "./contentTxn";

export const STALE_MESSAGE = "This has changed since you opened it. Open it again, then make your change.";

const stateChange = (state: ContentState): Change => ({ rel: STATE_FILE, files: new Map([["", serializeState(state)]]) });

async function commit(store: ContentStore, changes: Change[]): Promise<void> {
  await applyChanges(store.contentDir, changes);
  await store.changed();
}

async function readItem(store: ContentStore, id: ContentId, item: ItemFiles): Promise<Map<string, Uint8Array | string>> {
  const files = new Map<string, Uint8Array | string>();
  for (const file of effectiveFiles(id, item)) files.set(file.name, await store.readEffective(file));
  return files;
}

function checkImages(id: ContentId, images: readonly ImageWrite[]): void {
  if (images.length > 0 && !isFolderItem(id)) throw new Error("Pictures can only be changed in pets and themes");
  const seen = new Set<string>();
  for (const { name, data } of images) {
    if (!isContentFileName(name) || !name.endsWith(".png")) throw new Error(`${name} is not a picture name the app can use`);
    if (seen.has(name)) throw new Error(`${name} is listed twice`);
    seen.add(name);
    checkPng(name, data);
  }
}

/** Saves the document and any pictures, copying the item from stock the first time. */
export function writeContent(store: ContentStore, id: ContentId, text: string, revision: string, images: readonly ImageWrite[]): Promise<ContentDoc> {
  checkImages(id, images);
  return store.locked(async () => {
    const snapshot = await store.snapshot();
    const item = store.item(snapshot, id);
    const current = await store.document(id);
    if (current.revision !== revision) throw new Error(STALE_MESSAGE);
    if (current.text === text && images.length === 0) return current;

    let files: Map<string, Uint8Array | string> = new Map([["", text]]);
    if (isFolderItem(id)) {
      files = await readItem(store, id, item);
      files.set(DOCUMENT[kindOf(id)], text);
      for (const image of images) files.set(image.name, image.data);
    }
    const changes: Change[] = [{ rel: userRoot(id), files }];
    if (item.user.size === 0) {
      snapshot.state.stockHash[id] = await store.stockHash(id, item);
      changes.push(stateChange(snapshot.state));
    }
    await commit(store, changes);
    return store.document(id);
  });
}

function withName(text: string, name: string): string {
  const parsed = parse(text);
  if (!parsed.ok) throw new Error("Fix the mistakes in this item before making a copy of it");
  const has = typeof parsed.value === "object" && parsed.value !== null && "name" in parsed.value;
  return has ? setIn(text, ["name"], name) : insertKey(text, [], "name", name);
}

export function duplicateContent(store: ContentStore, id: ContentId, newSlug: string): Promise<ContentId> {
  return store.locked(async () => {
    if (!isFolderItem(id)) throw new Error("Only pets and themes can be copied");
    if (!isContentSlug(newSlug)) throw new Error("That folder name cannot be used");
    const snapshot = await store.snapshot();
    const item = store.item(snapshot, id);
    const newId = `${kindOf(id)}:${newSlug}` as ContentId;
    const folder = `${folderOf(newId)}/`;
    if ([...snapshot.sourceFiles, ...snapshot.userFiles].some((p) => p.startsWith(folder))) {
      throw new Error(`There is already a ${kindOf(id)} called ${newSlug}`);
    }
    const files = await readItem(store, id, item);
    const doc = DOCUMENT[kindOf(id)];
    files.set(doc, withName(String(Buffer.from(files.get(doc) as Uint8Array)), nameFromSlug(newSlug)));
    delete snapshot.state.stockHash[newId];
    await commit(store, [{ rel: userRoot(newId), files }, stateChange(snapshot.state)]);
    return newId;
  });
}

/** Back to the stock version; an item the user added is deleted. */
export function resetContent(store: ContentStore, id: ContentId): Promise<void> {
  return store.locked(async () => {
    const snapshot = await store.snapshot();
    const item = store.item(snapshot, id);
    if (item.user.size === 0) return;
    const { state } = snapshot;
    delete state.stockHash[id];
    if (!item.stock.has(documentPath(id).split("/").at(-1) ?? "")) {
      // The fallback is worked out on the next read (resolveActive): the first stock item.
      if (kindOf(id) === "pet" && state.activePet === slugOf(id)) state.activePet = null;
      if (kindOf(id) === "theme" && state.activeTheme === slugOf(id)) state.activeTheme = null;
    }
    await commit(store, [{ rel: userRoot(id), files: null }, stateChange(state)]);
  });
}

export function setActiveContent(store: ContentStore, id: ContentId): Promise<void> {
  return store.locked(async () => {
    if (!isFolderItem(id)) throw new Error("Only a pet or a theme can be chosen");
    const snapshot = await store.snapshot();
    store.item(snapshot, id);
    if (kindOf(id) === "pet") snapshot.state.activePet = slugOf(id);
    else snapshot.state.activeTheme = slugOf(id);
    await commit(store, [stateChange(snapshot.state)]);
  });
}
