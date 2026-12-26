import { BrowserWindow, nativeTheme } from "electron";
import { SETTINGS_VERSION, classifySettingsFile, defaultSettings, healSettings, healSettingsPatch, windowBackground, type Settings } from "../../shared/settings";
import { log } from "../features/logger";
import { quarantineJson, readJsonFile, removeJson, writeJson } from "./jsonStore";

const FILE = "settings.json";   // { version, values }; written atomically

const listeners = new Set<(s: Settings) => void>();
let current: Settings | null = null;
let newer = false;      // the file was written by a newer version: use defaults and never overwrite it
let damaged = false;    // the file exists but is not settings: moved aside before the first write

export function getSettings(): Settings {
  if (current) return current;
  const r = readJsonFile(FILE);
  if (r.status === "missing") return (current = defaultSettings());
  if (r.status === "unreadable") { damaged = true; return (current = defaultSettings()); }
  const kind = classifySettingsFile(r.value);
  newer = kind === "newer";
  damaged = kind === "damaged";
  if (newer) log.warn("settings", "The settings were saved by a newer version; using defaults and leaving them alone");
  return (current = kind === "ok" ? healSettings(r.value) : defaultSettings());
}

/** Moves a damaged file aside; a file that is already gone has nothing to protect. */
function quarantine(): void {
  try { log.warn("settings", `${FILE} is unreadable; moved to ${quarantineJson(FILE)}`); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

/** Persists unless the settings belong to a newer version; damaged ones are moved aside first, never overwritten. */
function persist(next: Settings): void {
  if (newer) return;
  if (damaged) {
    try { quarantine(); damaged = false; } catch (e) {
      log.error("settings", "Could not move the unreadable settings aside; not saving", e);
      return;
    }
  }
  if (!writeJson(FILE, { version: SETTINGS_VERSION, values: next })) log.error("settings", `Could not save the settings: ${FILE} could not be written`);
}

/** nativeTheme follows the mode (menus, dialogs, prefers-color-scheme); the window background follows the theme. */
export function applySettingsToNative(s: Settings = getSettings()): void {
  nativeTheme.themeSource = s.mode;
  const bg = windowBackground(s, nativeTheme.shouldUseDarkColors);
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.setBackgroundColor(bg);
}

function notify(s: Settings): void {
  for (const cb of [...listeners]) {
    try { cb(s); } catch { /* one bad listener must not stop the others */ }
  }
}

/** `patch` is untrusted: unknown and invalid keys are dropped. */
export function updateSettings(patch: unknown): Settings {
  const prev = getSettings();
  const next = { ...prev, ...healSettingsPatch(patch) };
  if ((Object.keys(next) as (keyof Settings)[]).every((k) => next[k] === prev[k])) return prev;
  current = next;
  persist(next);
  applySettingsToNative(next);
  notify(next);
  return next;
}

/** Data reset: back to defaults and the stored settings removed (newer ones too). */
export function resetSettings(): Settings {
  try { removeJson(FILE); } catch (e) { log.error("settings", "Could not clear the settings", e); }
  newer = damaged = false;
  current = defaultSettings();
  applySettingsToNative(current);
  notify(current);
  return current;
}

export function onSettingsChanged(cb: (s: Settings) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
