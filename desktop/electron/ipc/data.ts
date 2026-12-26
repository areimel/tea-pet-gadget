import { app, shell } from "electron";
import { clearUpdateCache } from "../features/update";
import { resetSettings } from "../store/settings";
import { handle } from "./handle";
import { v } from "./validate";

export function register(): void {
  // Deletes the settings and the cached release; the window position and the log files are kept on purpose.
  handle("data:reset", v.none, () => { resetSettings(); clearUpdateCache(); });
  handle("data:show-folder", v.none, async () => { await shell.openPath(app.getPath("userData")); });
}
