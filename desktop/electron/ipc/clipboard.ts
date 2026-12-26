import { clipboard } from "electron";
import { MAX_CLIPBOARD_WRITE } from "../../shared/ipc/clipboard";
import { handle } from "./handle";
import { v } from "./validate";

export function register(): void {
  handle("clipboard:write", v.args(v.string({ max: MAX_CLIPBOARD_WRITE })), async (text) => { await clipboard.writeText(text); });
}
