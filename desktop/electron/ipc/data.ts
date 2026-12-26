import { app, shell } from "electron";
import { resetData } from "../features/resetData";
import { clearUpdateCache } from "../features/update";
import { handle } from "./handle";
import { v } from "./validate";

export function register(): void {
  // Deletes the settings and the cached release; the window position and the log files are kept on purpose.
  handle("data:reset", v.none, () => resetData(clearUpdateCache));
  handle("data:show-folder", v.none, async () => { await shell.openPath(app.getPath("userData")); });
}
