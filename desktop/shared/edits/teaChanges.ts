/** What differs between two teas.yaml texts, in plain words, each with a text edit that puts it back. */
import { insertItem, removeKey, setIn, YamlEditError, type KeyPath } from "../yaml";
import { formatSeconds, readTeas, removeSteep, removeTea, teaTitle, tempLabel, type Tea } from "./teas";
import { inputText, parsedValue, valueIn, writeValue } from "./values";

export interface TeaChange {
  /** Unique in one list: "tea:<index>:<field>", "removed:<index>", "order" or "file". */
  key: string;
  /** The tea's name; empty for a change to the list as a whole. */
  tea: string;
  what: string;
  from: string;
  to: string;
  /** Puts this one thing back; null where that cannot be done cleanly. */
  undo: ((text: string) => string) | null;
}

interface Side { teas: Tea[]; raw: unknown[] }

function read(text: string): Side | null {
  try {
    const value = parsedValue(text);
    const teas = readTeas(value);
    const list = valueIn(value, ["teas"]);
    return teas && { teas, raw: Array.isArray(list) ? list : [] };
  } catch {
    return null;
  }
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The same water and steep times, both known: what a renamed tea still shares with itself. */
const sameBrew = (a: Tea, b: Tea): boolean => !!a.steeps && same(a.temp, b.temp) && same(a.steeps, b.steeps);

/**
 * For each current tea the base tea it was: by name (ignoring case), then by an equal temperature and steeps
 * (a renamed tea, even when one above it was deleted), then by position.
 */
function match(base: Tea[], now: Tea[]): (number | null)[] {
  const free = new Set(base.keys());
  const pairs: (number | null)[] = now.map(() => null);
  const pass = (is: (was: Tea, tea: Tea) => boolean): void => now.forEach((tea, i) => {
    if (pairs[i] !== null) return;
    const j = [...free].find((k) => is(base[k]!, tea));
    if (j !== undefined) { free.delete(j); pairs[i] = j; }
  });
  pass((was, tea) => was.name.toLowerCase() === tea.name.toLowerCase());
  pass(sameBrew);
  return pairs.map((j, i) => j ?? (free.delete(i) ? i : null));
}

const timeText = (v: unknown): string => formatSeconds(v) || inputText(v);
const temperature = (v: unknown): string => tempLabel(v) || "none";

/**
 * An edit of the tea at `index` while it is still called `name`, else of the first one called so (names can
 * repeat, so the place comes first); the text comes back unchanged if the edit cannot be made.
 */
const onTea = (name: string, index: number, edit: (text: string, at: number) => string) => (text: string): string => {
  try {
    const teas = read(text)?.teas ?? [];
    const found = teas[index]?.name === name ? index : teas.findIndex((t) => t.name === name);
    return edit(text, found >= 0 ? found : index);
  } catch (e) {
    if (e instanceof YamlEditError) return text;
    throw e;
  }
};

/** Writes the base's value at a tea's key, or removes the key the base did not have. */
const restore = (text: string, path: KeyPath, value: unknown): string =>
  value === undefined ? removeKey(text, path) : writeValue(text, path, value);

function teaDiff(oldRaw: unknown, newRaw: unknown, old: Tea, tea: Tea, i: number): TeaChange[] {
  const out: TeaChange[] = [];
  const title = teaTitle(tea);
  const add = (field: string, what: string, from: string, to: string, edit: (text: string, at: number) => string): void => {
    out.push({ key: `tea:${i}:${field}`, tea: title, what: `${title}, ${what}`, from, to, undo: onTea(tea.name, i, edit) });
  };
  if (!old.readable || !tea.readable) {
    if (!same(oldRaw, newRaw)) add("details", "details", inputText(oldRaw), inputText(newRaw), (t, at) => setIn(t, ["teas", at], oldRaw));
    return out;
  }
  const oldName = valueIn(oldRaw, ["name"]);
  if (!same(oldName, valueIn(newRaw, ["name"]))) {
    add("name", "name", old.name, tea.name, (t, at) => restore(t, ["teas", at, "name"], oldName));
  }
  if (!same(old.temp, tea.temp)) {
    add("temp", "water", temperature(old.temp), temperature(tea.temp), (t, at) => restore(t, ["teas", at, "temp_c"], old.temp));
  }
  const before = old.steeps;
  const after = tea.steeps;
  if (!before || !after) {
    const oldSteeps = valueIn(oldRaw, ["steeps"]);
    const newSteeps = valueIn(newRaw, ["steeps"]);
    const list = (v: unknown): string => (Array.isArray(v) ? v.map(timeText).join(", ") : inputText(v)) || "none";
    if (!same(oldSteeps, newSteeps)) {
      add("steeps", "steep times", list(oldSteeps), list(newSteeps), (t, at) => restore(t, ["teas", at, "steeps"], oldSteeps));
    }
    return out;
  }
  for (let s = 0; s < Math.max(before.length, after.length); s++) {
    const field = `steep${s}`;
    const what = `steep ${s + 1}`;
    const value = before[s];
    if (s >= before.length) add(field, what, "none", timeText(after[s]), (t, at) => removeSteep(t, at, s));
    else if (s >= after.length) {
      add(field, what, timeText(value), "none", (t, at) => {
        const length = read(t)?.teas[at]?.steeps?.length ?? 0;
        return insertItem(t, ["teas", at, "steeps"], Math.min(s, length), value);
      });
    } else if (!same(value, after[s])) {
      add(field, what, timeText(value), timeText(after[s]), (t, at) => setIn(t, ["teas", at, "steeps", s], value));
    }
  }
  return out;
}

export function teaChanges(baseText: string, text: string): TeaChange[] {
  if (baseText === text) return [];
  const base = read(baseText);
  const now = read(text);
  if (!base || !now) {
    return [{ key: "file", tea: "", what: "Tea list", from: base ? "readable" : "cannot be read", to: now ? "readable" : "cannot be read", undo: null }];
  }
  const pairs = match(base.teas, now.teas);
  const out: TeaChange[] = [];
  now.teas.forEach((tea, i) => {
    const j = pairs[i];
    if (j !== null && j !== undefined) {
      out.push(...teaDiff(base.raw[j], now.raw[i], base.teas[j]!, tea, i));
      return;
    }
    const title = teaTitle(tea);
    out.push({ key: `tea:${i}:added`, tea: title, what: `${title}, new tea`, from: "none", to: "added", undo: onTea(tea.name, i, removeTea) });
  });
  base.teas.forEach((tea, j) => {
    if (pairs.includes(j)) return;
    const title = teaTitle(tea);
    out.push({ key: `removed:${j}`, tea: title, what: `${title}, tea`, from: "in the list", to: "removed", undo: null });
  });
  const kept = pairs.flatMap((j, i) => (j === null ? [] : [{ i, j }]));
  if (kept.some((p, k) => k > 0 && p.j < kept[k - 1]!.j)) {
    const names = (list: { i: number }[]) => list.map(({ i }) => teaTitle(now.teas[i]!)).join(", ");
    out.push({ key: "order", tea: "", what: "Tea order", from: names([...kept].sort((a, b) => a.j - b.j)), to: names(kept), undo: null });
  }
  return out;
}

/** How many teas have a change of their own (a new order alone is none). */
export const editedTeaCount = (changes: readonly TeaChange[]): number =>
  new Set(changes.filter((c) => c.tea !== "").map((c) => c.key.split(":").slice(0, 2).join(":"))).size;
