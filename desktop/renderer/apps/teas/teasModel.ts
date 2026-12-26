/** The teas of a parsed teas.yaml, read defensively, and the text edits on the list. No limits here. */
import { insertItem, insertKey, moveItem, parse, removeItem, setIn, YamlEditError } from "../../../shared/yaml";
import { inputText, valueIn } from "../../content/values";

export interface Tea {
  /** False when the list item is not a set of fields, so it cannot be edited field by field. */
  readable: boolean;
  name: string;
  temp: unknown;
  /** Null when `steeps` is missing or not a list. */
  steeps: unknown[] | null;
}

/** Starting values for something new; the build's checker owns what is allowed. */
const NEW_NAME = "New tea";
const NEW_TEMP = 90;
const NEW_SECONDS = 30;

function readTea(item: unknown): Tea {
  const readable = typeof item === "object" && item !== null && !Array.isArray(item);
  const steeps = valueIn(item, ["steeps"]);
  return {
    readable,
    name: inputText(readable ? valueIn(item, ["name"]) : item),
    temp: valueIn(item, ["temp_c"]),
    steeps: Array.isArray(steeps) ? steeps : null,
  };
}

/** The list in order. Empty when there is none; null when `teas` is something other than a list. */
export function readTeas(value: unknown): Tea[] | null {
  const list = valueIn(value, ["teas"]);
  if (Array.isArray(list)) return list.map(readTea);
  const isMapping = typeof value === "object" && value !== null && !Array.isArray(value);
  return (list === null && isMapping) || (list === undefined && (isMapping || value === null)) ? [] : null;
}

export const teaTitle = (tea: Tea): string => tea.name.trim() || "Unnamed tea";

export function teaSummary(tea: Tea): string {
  if (!tea.readable) return "Not set up as a tea";
  const temp = inputText(tea.temp);
  const count = tea.steeps?.length ?? 0;
  return `${temp === "" ? "No temperature" : `${temp} °C`} · ${count === 1 ? "1 steep" : `${count} steeps`}`;
}

/** 90 -> "1:30". Empty for anything that is not a whole number of seconds. */
export function formatSeconds(value: unknown): string {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return "";
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

/** `base`, else "base 2", "base 3", …: the first one no tea has, ignoring case. */
export function freeName(teas: readonly Tea[], base: string): string {
  const taken = new Set(teas.map((t) => t.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  return name;
}

function parsed(text: string): unknown {
  const doc = parse(text);
  if (!doc.ok) throw new YamlEditError("invalid", doc.message);
  return doc.value;
}

/** Puts a tea at `index`, creating the list when the file has none. */
function insertTea(text: string, index: number, tea: unknown): string {
  const value = parsed(text);
  // A file of comments only has no mapping yet to add the key to.
  if (value === null) return setIn(`${text}${text && !text.endsWith("\n") ? "\n" : ""}teas:\n`, ["teas"], [tea]);
  const list = valueIn(value, ["teas"]);
  if (list === undefined) return insertKey(text, [], "teas", [tea]);
  if (list === null) return setIn(text, ["teas"], [tea]);
  return insertItem(text, ["teas"], index, tea);
}

/** A new tea at the end of the list. */
export function addTea(text: string): string {
  const teas = readTeas(parsed(text)) ?? [];
  return insertTea(text, teas.length, { name: freeName(teas, NEW_NAME), temp_c: NEW_TEMP, steeps: [NEW_SECONDS] });
}

/** A copy of tea `index` right after it, under a free name. */
export function duplicateTea(text: string, index: number): string {
  const value = parsed(text);
  const source = valueIn(value, ["teas", index]);
  const teas = readTeas(value) ?? [];
  const tea = teas[index];
  if (source === undefined || !tea) throw new YamlEditError("not-found", `no such tea: ${index}`);
  const copy = tea.readable && tea.name ? { ...(source as object), name: freeName(teas, tea.name) } : source;
  return insertTea(text, index + 1, copy);
}

export const removeTea = (text: string, index: number): string => removeItem(text, ["teas"], index);
export const moveTea = (text: string, from: number, to: number): string => moveItem(text, ["teas"], from, to);

/** A steep after the last one, starting from its time. */
export function addSteep(text: string, tea: number): string {
  const steeps = valueIn(parsed(text), ["teas", tea, "steeps"]);
  if (!Array.isArray(steeps)) {
    const path = ["teas", tea, "steeps"];
    return steeps === undefined ? insertKey(text, ["teas", tea], "steeps", [NEW_SECONDS]) : setIn(text, path, [NEW_SECONDS]);
  }
  const last: unknown = steeps[steeps.length - 1];
  const seconds = typeof last === "number" && Number.isFinite(last) ? last : NEW_SECONDS;
  return insertItem(text, ["teas", tea, "steeps"], steeps.length, seconds);
}

export const removeSteep = (text: string, tea: number, steep: number): string =>
  removeItem(text, ["teas", tea, "steeps"], steep);
