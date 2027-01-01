import type { SaveState, TitleInfo } from "./ShellContext";

export const SAVE_LABEL: Record<SaveState, string> = {
  saved: "Saved", saving: "Saving", unsaved: "Unsaved changes", error: "Save failed",
};

/** Pure: what the footer says about the open screen's saving, or null when the screen saves nothing. */
export const saveStatus = (info: TitleInfo | null): string | null => (info?.saveState ? SAVE_LABEL[info.saveState] : null);
