import { invoke } from "./define";

export const MAX_CLIPBOARD_WRITE = 1_000_000;

/** The page has no clipboard of its own: main writes plain text for it (the update dialog's "Copy command"). */
export const clipboardIpc = {
  "clipboard:write": invoke<[text: string], void>(),     // max 1 MB
} as const;
