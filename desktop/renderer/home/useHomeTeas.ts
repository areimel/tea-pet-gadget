// Home's teas: the same editing model as the Teas section (undo, redo), saved as it changes and before leaving.

import { useCallback, useMemo, useState } from "react";
import { readTeas, type Tea } from "../../shared/edits/teas";
import { formatKeyPath, type KeyPath } from "../../shared/yaml";
import { errorsFor } from "../content/errorMap";
import { useContentDoc } from "../content/useContentDoc";
import { useLatest } from "../hooks/useLatest";
import { home } from "./homeDefinition";
import { SAVE_WORDS, type SaveStateWord } from "./autoSaveModel";
import { useAutoSave } from "./useAutoSave";

const [save, undo, redo] = home.commands!.map((c) => c.id) as [string, string, string];
const COMMANDS = { save, undo, redo };

export interface HomeTeas {
  loaded: boolean;
  /** The current teas.yaml text. */
  text: string | null;
  /** Null when unreadable (or not loaded). */
  teas: readonly Tea[] | null;
  selected: number;
  select(index: number): void;
  steep: number;
  selectSteep(index: number): void;
  /** A pure text edit; it is saved by itself. Edits with the same merge key in quick succession are one undo step. */
  edit(change: (text: string) => string, mergeKey?: string): void;
  saveNow(): void;
  /** True once the latest text is saved; false when it cannot be. */
  flush(): Promise<boolean>;
  saveState: SaveStateWord;
  saveWords: string;
  /** The content check's messages: `fieldError` for the places in `shown`, the rest in `banner`. */
  check(shown: readonly KeyPath[]): Pick<ReturnType<typeof errorsFor>, "fieldError" | "banner">;
}

const within = (index: number, length: number): number => Math.max(0, Math.min(index, length - 1));

export function useHomeTeas(): HomeTeas {
  const doc = useContentDoc("teas", COMMANDS, { saveOnLeave: true });
  const ready = doc.status === "ready";
  const teas = useMemo(() => (doc.value === undefined ? null : readTeas(doc.value)), [doc.value]);
  const [pick, setPick] = useState({ tea: 0, steep: 0 });
  const selected = within(pick.tea, teas?.length ?? 0);
  const steep = within(pick.steep, teas?.[selected]?.steeps?.length ?? 0);

  // Choosing another tea starts at its first steep.
  const select = useCallback((tea: number) => setPick((p) => (p.tea === tea ? p : { tea, steep: 0 })), []);
  const selectSteep = useCallback((at: number) => setPick((p) => ({ ...p, steep: at })), []);
  const latest = useLatest(doc);
  const edit = useCallback((change: (text: string) => string, mergeKey?: string) => {
    latest.current.edit(change, mergeKey);
  }, [latest]);
  const { saveState, saveNow } = useAutoSave(doc);

  const { validation, sinceCheck, item } = doc;
  const check = useCallback((shown: readonly KeyPath[]) =>
    errorsFor(validation, "teas", new Set(shown.map(formatKeyPath)), item?.document, sinceCheck),
  [validation, sinceCheck, item]);

  return {
    loaded: doc.status !== "loading", text: ready ? doc.text : null, teas,
    selected, select, steep, selectSteep, edit, saveNow, flush: doc.flush, saveState, saveWords: SAVE_WORDS[saveState], check,
  };
}
