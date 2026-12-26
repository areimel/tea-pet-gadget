// What "data reset" does, in the app and in tea-pet. No electron import.
import { resetSettings } from "../store/settingsStore";
import { removeCache } from "./updateFlow";

/** The settings go back to their defaults and the last update check is forgotten (the app also stops one). */
export function resetData(forgetUpdateCheck: () => void = removeCache): void {
  resetSettings();
  forgetUpdateCheck();
}
