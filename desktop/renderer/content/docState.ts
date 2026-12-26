/** The editing model, pure. The file TEXT is the state; undo and redo are stacks of whole snapshots. */
import type { ContentDoc, ContentId, PickedPng } from "../../shared/ipc/content";

/** Pictures picked but not yet saved, by the file name they will be written as. */
export type PendingImages = Readonly<Record<string, PickedPng>>;
export interface Snapshot { text: string; images: PendingImages }

export const MAX_HISTORY = 100;
/** Edits with the same merge key closer together than this are one undo step. */
export const COALESCE_MS = 1000;

export interface DocState extends Snapshot {
  id: ContentId | null;
  loaded: boolean;
  savedText: string;
  /** The saved text the checker's last answer is about. */
  checkedText: string;
  revision: string;
  undo: readonly Snapshot[];
  redo: readonly Snapshot[];
  mergeKey: string | null;
  editedAt: number;
}

export type DocAction =
  | { type: "open"; id: ContentId | null }
  /** A read from disk: history and pending pictures are dropped. */
  | { type: "load"; id: ContentId; doc: ContentDoc }
  | { type: "edit"; text: string; mergeKey?: string; now: number }
  | { type: "image"; name: string; image: PickedPng; now: number }
  /** The checker has answered about the files as saved. */
  | { type: "checked" }
  | { type: "undo" }
  | { type: "redo" }
  /** `sent` is what was written; the owner may have typed on while it was. */
  | { type: "saved"; id: ContentId; doc: ContentDoc; sent: Snapshot };

export const openState = (id: ContentId | null): DocState => ({
  id, loaded: false, text: "", savedText: "", checkedText: "", revision: "", images: {}, undo: [], redo: [], mergeKey: null, editedAt: 0,
});

export const isDirty = (s: DocState): boolean => s.text !== s.savedText || Object.keys(s.images).length > 0;

function push(s: DocState, next: Snapshot, mergeKey: string | null, now: number): DocState {
  const merged = mergeKey !== null && mergeKey === s.mergeKey && now - s.editedAt < COALESCE_MS && s.undo.length > 0;
  const undo = merged ? s.undo : [...s.undo, { text: s.text, images: s.images }].slice(-MAX_HISTORY);
  return { ...s, ...next, undo, redo: [], mergeKey, editedAt: now };
}

function step(s: DocState, from: "undo" | "redo"): DocState {
  const to = from === "undo" ? "redo" : "undo";
  const target = s[from][s[from].length - 1];
  if (!target) return s;
  const here = { text: s.text, images: s.images };
  return { ...s, ...target, [from]: s[from].slice(0, -1), [to]: [...s[to], here], mergeKey: null };
}

export function reduce(s: DocState, a: DocAction): DocState {
  switch (a.type) {
    case "open":
      return openState(a.id);
    case "load":
      if (a.id !== s.id) return s;
      return { ...openState(a.id), loaded: true, text: a.doc.text, savedText: a.doc.text,
        checkedText: a.doc.text, revision: a.doc.revision };
    case "edit":
      if (!s.loaded || a.text === s.text) return s;
      return push(s, { text: a.text, images: s.images }, a.mergeKey ?? null, a.now);
    case "image":
      if (!s.loaded) return s;
      return push(s, { text: s.text, images: { ...s.images, [a.name]: a.image } }, null, a.now);
    case "checked":
      return s.checkedText === s.savedText ? s : { ...s, checkedText: s.savedText };
    case "undo":
      return step(s, "undo");
    case "redo":
      return step(s, "redo");
    case "saved": {
      if (a.id !== s.id) return s;
      const images = Object.fromEntries(Object.entries(s.images).filter(([name, img]) => a.sent.images[name] !== img));
      const text = s.text === a.sent.text ? a.doc.text : s.text;
      return { ...s, text, images, savedText: a.doc.text, revision: a.doc.revision, mergeKey: null };
    }
  }
}
