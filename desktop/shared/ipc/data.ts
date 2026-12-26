import { invoke } from "./define";

export const dataIpc = {
  "data:reset": invoke<[], void>(),                      // deletes settings; emits settings:changed
  "data:show-folder": invoke<[], void>(),                // shell.openPath(userData)
} as const;
