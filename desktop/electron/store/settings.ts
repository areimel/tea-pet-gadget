// The settings as the app uses them: the saved ones (settingsStore.ts), with the native side of the app set up.
import { nativeTheme } from "electron";

export * from "./settingsStore";

/** The app has one light look: menus, dialogs and prefers-color-scheme are kept light whatever the OS says. */
export function applySettingsToNative(): void {
  nativeTheme.themeSource = "light";
}
