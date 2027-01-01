import { isObject } from "./heal";

export interface Settings {
  notifications: boolean;    // default true
  keepOnTop: boolean;        // window stays above others; default false (not possible on Wayland)
  sidebarOpen: boolean;      // the shell's sidebar is shown; default true
  autoCheckUpdates: boolean; // look for a newer release at start and once a day; default true
  skippedVersion: string | null;   // a release the user chose to skip (x.y.z); null = none
}
// file settings.json = { version, values }. Adding a key with a default needs no bump: an older file simply
// lacks it and heals to the default. Bump only when a stored key changes meaning, with a migration here.
export const SETTINGS_VERSION = 1;

/** A plain release version, x.y.z (no pre-release part: the updater ignores pre-releases). */
export const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;

export function defaultSettings(): Settings {
  return { notifications: true, keepOnTop: false, sidebarOpen: true, autoCheckUpdates: true, skippedVersion: null };
}

/** Keeps only the keys whose value is valid, so a patch and a stored file share one rule set. */
export function healSettingsPatch(raw: unknown): Partial<Settings> {
  const out: Partial<Settings> = {};
  if (!isObject(raw)) return out;
  if (typeof raw.notifications === "boolean") out.notifications = raw.notifications;
  if (typeof raw.keepOnTop === "boolean") out.keepOnTop = raw.keepOnTop;
  if (typeof raw.sidebarOpen === "boolean") out.sidebarOpen = raw.sidebarOpen;
  if (typeof raw.autoCheckUpdates === "boolean") out.autoCheckUpdates = raw.autoCheckUpdates;
  if (raw.skippedVersion === null) out.skippedVersion = null;
  else if (typeof raw.skippedVersion === "string" && VERSION.test(raw.skippedVersion)) out.skippedVersion = raw.skippedVersion;
  return out;
}

/**
 * What a parsed settings.json is: usable (`ok`, including a bare values object), written by a newer
 * version (`newer`: read defaults, never overwrite), or not settings at all (`damaged`).
 */
export function classifySettingsFile(raw: unknown): "ok" | "newer" | "damaged" {
  if (!isObject(raw)) return "damaged";
  if (!isObject(raw.values)) return "values" in raw || "version" in raw ? "damaged" : "ok";
  if (typeof raw.version !== "number") return "damaged";
  return raw.version > SETTINGS_VERSION ? "newer" : "ok";
}

/**
 * Accepts the stored envelope `{ version, values }` or a bare values object. A file written by a newer
 * version (higher `version`) is not understood and gives the defaults; missing or bad keys get defaults.
 */
export function healSettings(raw: unknown): Settings {
  let values: unknown = raw;
  if (isObject(raw) && isObject(raw.values)) {
    if (typeof raw.version !== "number" || raw.version > SETTINGS_VERSION) return defaultSettings();
    values = raw.values;
  }
  return { ...defaultSettings(), ...healSettingsPatch(values) };
}
