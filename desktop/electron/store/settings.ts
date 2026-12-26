// The settings as the app uses them: the saved ones (settingsStore.ts) applied to the native windows and menus.
import { BrowserWindow, nativeTheme } from "electron";
import { windowBackground, type Settings } from "../../shared/settings";
import { getSettings, onSettingsChanged } from "./settingsStore";

export * from "./settingsStore";

/** nativeTheme follows the mode (menus, dialogs, prefers-color-scheme); the window background follows the theme. */
export function applySettingsToNative(s: Settings = getSettings()): void {
  nativeTheme.themeSource = s.mode;
  const bg = windowBackground(s, nativeTheme.shouldUseDarkColors);
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.setBackgroundColor(bg);
}

// Registered on import, so it runs before any listener an importer of this file adds.
onSettingsChanged(applySettingsToNative);
