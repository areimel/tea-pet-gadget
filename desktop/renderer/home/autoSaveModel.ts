// When Home saves by itself, and what it says about saving. Pure.

/** Long enough that a burst of stepper clicks is one write. */
export const AUTO_SAVE_MS = 400;

export interface AutoSaveInput {
  text: string;
  dirty: boolean;
  saving: boolean;
  /** The text of the last save that was started; null once the file holds what is on screen. */
  attempted: string | null;
  /** The text of the write under way, whoever started it. */
  sending?: string | null;
}

export type SaveStateWord = "saved" | "saving" | "unsaved" | "failed";

/** A text that was already sent and is still not saved failed (or was refused): it is not sent again by itself. */
export const shouldAutoSave = ({ text, dirty, saving, attempted }: AutoSaveInput): boolean =>
  dirty && !saving && text !== attempted;

/** A clean document forgets the attempt, so the same text is saved again if it comes back. */
export const nextAttempted = ({ dirty, saving, attempted, sending }: AutoSaveInput): string | null => {
  if (saving) return sending ?? attempted;
  return dirty ? attempted : null;
};

export function saveStateOf({ text, dirty, saving, attempted }: AutoSaveInput): SaveStateWord {
  if (saving) return "saving";
  if (!dirty) return "saved";
  return text === attempted ? "failed" : "unsaved";
}

export const SAVE_WORDS: Record<SaveStateWord, string> = {
  saved: "Saved on this computer",
  saving: "Saving…",
  unsaved: "Not saved yet",
  // The reason is in the message the editing model shows.
  failed: "Could not save: press Save to try again",
};
