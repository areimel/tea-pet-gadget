// Export and import of the user's content between the store and a pack (packZip.ts).
import type { ContentId } from "../../../shared/ipc/content";
import { STATE_FILE, kindOf, slugOf, userRoot } from "./contentRules";
import { serializeState } from "./contentState";
import type { ContentStore } from "./contentStore";
import { type Change, applyChanges } from "./contentTxn";
import { CREDITS_FILE, type Pack, writePack } from "./packZip";

export function exportPack(store: ContentStore): Promise<Uint8Array> {
  return store.locked(async () => {
    const { userFiles, state, activePet, activeTheme } = await store.snapshot();
    const files = new Map<string, Uint8Array>();
    for (const path of userFiles) files.set(path, await store.readUser(path));
    return writePack(files, { ...state, activePet, activeTheme }, await store.readSource(CREDITS_FILE));
  });
}

/**
 * Brings a pack's items in, all or nothing. `confirm` is asked when the user already has their own copy of some
 * of them; null means they said no. It runs without the lock, so the answer is checked again afterwards.
 */
export async function importPack(store: ContentStore, pack: Pack, confirm: (names: string[]) => Promise<boolean>): Promise<ContentId[] | null> {
  const incoming = [...pack.items.keys()];
  const listed = await store.list();
  const own = listed.filter((i) => i.origin !== "stock" && pack.items.has(i.id));
  if (own.length > 0 && !(await confirm(own.map((i) => i.name)))) return null;
  const confirmed = new Set(own.map((i) => i.id));
  return store.locked(async () => {
    const snapshot = await store.snapshot();
    const { state } = snapshot;
    const changes: Change[] = [];
    for (const [id, files] of pack.items) {
      const item = snapshot.items.get(id);
      if (item && item.user.size > 0 && !confirmed.has(id)) throw new Error("Your content changed while importing. Try again.");
      changes.push({ rel: userRoot(id), files });
      delete state.stockHash[id];
      if (item && item.stock.size > 0) state.stockHash[id] = pack.state.stockHash[id] ?? (await store.stockHash(id, item));
    }
    const exists = (id: ContentId) => snapshot.items.has(id) || pack.items.has(id);
    const { activePet, activeTheme } = pack.state;
    if (activePet && exists(`pet:${activePet}`)) state.activePet = activePet;
    if (activeTheme && exists(`theme:${activeTheme}`)) state.activeTheme = activeTheme;
    // An active choice the pack did not change stays as it was; a stale slug is resolved on the next read.
    changes.push({ rel: STATE_FILE, files: new Map([["", serializeState(state)]]) });
    await applyChanges(store.contentDir, changes);
    await store.changed();
    return incoming.sort((a, b) => kindOf(a).localeCompare(kindOf(b)) || slugOf(a).localeCompare(slugOf(b)));
  });
}
