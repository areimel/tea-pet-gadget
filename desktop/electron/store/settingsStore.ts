// The saved settings, without anything native: the app (settings.ts) and the command line both use this file.
// Both may run at once, so the file is read again each time, and a write merges onto what is there now.
import { join } from "node:path";
import { SETTINGS_VERSION, classifySettingsFile, defaultSettings, healSettings, healSettingsPatch, type Settings } from "../../shared/settings";
import { BusyError, tryLock } from "../features/engine/processLock";
import { host } from "../features/host";
import { log } from "../features/logger";
import { watchFiles } from "./fileWatch";
import { parseJsonRead, quarantineJson, readTextFile, removeJson, writeJson, type TextRead } from "./jsonStore";

const FILE = "settings.json";   // { version, values }; written atomically
const LOCK_WAIT_MS = 2000;
const LOCK_POLL_MS = 20;

const listeners = new Set<(s: Settings) => void>();
let current: Settings | null = null;
let announced: Settings | null = null;   // what the listeners last heard (or the first value read)
let seen: string | null = null;          // the file as this process last read or wrote it
let newer = false;      // the file was written by a newer version: use defaults and never overwrite it
let damaged = false;    // the file exists but is not settings: moved aside before the first write

const stamp = (r: TextRead): string => (r.status === "ok" ? `ok:${r.text}` : r.status);

function parse(read: TextRead): Settings {
  newer = damaged = false;
  const r = parseJsonRead(read);
  if (r.status === "missing") return defaultSettings();
  if (r.status === "unreadable") { damaged = true; return defaultSettings(); }
  const kind = classifySettingsFile(r.value);
  newer = kind === "newer";
  damaged = kind === "damaged";
  if (newer) log.warn("settings", "The settings were saved by a newer version; using defaults and leaving them alone");
  return kind === "ok" ? healSettings(r.value) : defaultSettings();
}

export function getSettings(): Settings {
  const read = readTextFile(FILE);
  // Unchanged: keep what is in memory (which may hold a change that could not be saved).
  if (current && stamp(read) === seen) return current;
  seen = stamp(read);
  current = parse(read);
  announced ??= current;
  return current;
}

/** True when a newer version of the app wrote the file: changes are then not saved. */
export function settingsAreNewer(): boolean {
  getSettings();
  return newer;
}

/** Runs a read-and-write while no other process does one. Short and synchronous, so the callers can stay so. */
function locked<T>(fn: () => T): T {
  const file = join(host().userData, "locks", "settings.lock");
  const deadline = Date.now() + LOCK_WAIT_MS;
  let release: (() => void) | null = null;
  while (!release) {
    try {
      release = tryLock(file, "saving the settings");
    } catch (e) {
      // A folder that cannot be written: go on, and the save itself reports it.
      if (!(e instanceof BusyError)) release = () => {};
      else if (Date.now() >= deadline) throw e;
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, LOCK_POLL_MS);
    }
  }
  try { return fn(); } finally { release(); }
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

const same = (a: Settings, b: Settings): boolean => (Object.keys(a) as (keyof Settings)[]).every((k) => a[k] === b[k]);

function notify(s: Settings): void {
  announced = s;
  for (const cb of [...listeners]) {
    try { cb(s); } catch { /* one bad listener must not stop the others */ }
  }
}

/** Tells the listeners only when this differs from what they last heard. */
function announce(s: Settings): void {
  if (!announced || !same(announced, s)) notify(s);
}

/** `patch` is untrusted: unknown and invalid keys are dropped. */
export function updateSettings(patch: unknown): Settings {
  const next = locked(() => {
    const prev = getSettings();
    const merged = { ...prev, ...healSettingsPatch(patch) };
    if (same(merged, prev)) return prev;
    current = merged;
    persist(merged);
    seen = stamp(readTextFile(FILE));
    return merged;
  });
  announce(next);
  return next;
}

/** Data reset: back to defaults and the stored settings removed (newer ones too). */
export function resetSettings(): Settings {
  const next = locked(() => {
    try { removeJson(FILE); } catch (e) { log.error("settings", "Could not clear the settings", e); }
    newer = damaged = false;
    seen = stamp(readTextFile(FILE));
    return (current = defaultSettings());
  });
  notify(next);
  return next;
}

export function onSettingsChanged(cb: (s: Settings) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Tells the listeners when another process changes the settings. Returns "stop". */
export function watchSettings(o: { debounceMs?: number } = {}): () => void {
  const look = (): void => announce(getSettings());
  const stop = watchFiles(host().userData, [FILE], look, o);
  look();
  return stop;
}
