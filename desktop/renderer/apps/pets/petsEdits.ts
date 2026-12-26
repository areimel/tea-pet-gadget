/** Every change the editor makes to pet.yaml, as pure `text => text` functions. */
import { insertItem, insertKey, moveItem, parse, removeItem, removeKey, setIn, YamlEditError } from "../../../shared/yaml";
import { valueIn, writeValue } from "../../content/values";
import { readAnimations } from "./petsModel";
import { renameKey } from "./yamlRename";

const NEW_FPS = 4;

function valueOf(text: string): unknown {
  const doc = parse(text);
  if (!doc.ok) throw new YamlEditError("invalid", doc.message);
  return doc.value;
}

const isMap = (v: unknown): boolean => typeof v === "object" && v !== null && !Array.isArray(v);

/** Adds `key` to the mapping `parent`, making the mapping when the file has none. */
function addTo(text: string, parent: string, key: string, value: unknown, before?: string): string {
  const map = valueIn(valueOf(text), [parent]);
  if (isMap(map)) return insertKey(text, [parent], key, value, before === undefined ? {} : { before });
  return writeValue(text, [parent], { [key]: value });
}

const referring = (text: string, animation: string): string[] => {
  const states = valueIn(valueOf(text), ["states"]);
  if (!isMap(states)) return [];
  return Object.keys(states as object).filter((s) => valueIn(states, [s, "animation"]) === animation);
};

/** A new animation with no frames yet: the owner clicks them in. */
export const addAnimation = (text: string, name: string): string =>
  addTo(text, "animations", name, { frames: [], fps: NEW_FPS });

/** Reactions that used it go back to "same as waiting". */
export function deleteAnimation(text: string, name: string): string {
  const states = referring(text, name);
  return states.reduce((out, state) => removeKey(out, ["states", state]), removeKey(text, ["animations", name]));
}

export function renameAnimation(text: string, from: string, to: string): string {
  if (from === to) return text;
  const states = referring(text, from);
  return states.reduce((out, state) => setIn(out, ["states", state, "animation"], to), renameKey(text, ["animations", from], to));
}

const framesPath = (name: string) => ["animations", name, "frames"];
const framesOf = (text: string, name: string) => readAnimations(valueOf(text)).find((a) => a.name === name)?.frames ?? [];

export function appendFrame(text: string, name: string, frame: number): string {
  if (!Array.isArray(valueIn(valueOf(text), framesPath(name)))) return writeValue(text, framesPath(name), [frame]);
  return insertItem(text, framesPath(name), framesOf(text, name).length, frame);
}

export const removeFrame = (text: string, name: string, index: number): string => removeItem(text, framesPath(name), index);

export function moveFrame(text: string, name: string, from: number, to: number): string {
  if (to < 0 || to >= framesOf(text, name).length) return text;
  return moveItem(text, framesPath(name), from, to);
}

/** `loop` defaults to false and the stock files leave it out then, so off removes the key. */
export function setLoop(text: string, name: string, on: boolean): string {
  const path = ["animations", name, "loop"];
  if (on) return writeValue(text, path, true);
  return valueIn(valueOf(text), path) === undefined ? text : removeKey(text, path);
}

/** "" removes the reaction. A new entry is written in the order of `order` (the contract's states). */
export function setReactionAnimation(text: string, state: string, animation: string, order: readonly string[] = []): string {
  const value = valueOf(text);
  const entry = valueIn(value, ["states", state]);
  if (animation === "") return entry === undefined ? text : removeKey(text, ["states", state]);
  if (isMap(entry)) return writeValue(text, ["states", state, "animation"], animation);
  if (entry !== undefined) return setIn(text, ["states", state], { animation });
  const later = order.slice(order.indexOf(state) + 1);
  const before = order.includes(state) ? later.find((s) => valueIn(value, ["states", s]) !== undefined) : undefined;
  return addTo(text, "states", state, { animation }, before);
}

/** "none" (or "") removes the key: it is the default. */
export function setReactionMotion(text: string, state: string, motion: string): string {
  const path = ["states", state, "motion"];
  if (motion !== "" && motion !== "none") return writeValue(text, path, motion);
  return valueIn(valueOf(text), path) === undefined ? text : removeKey(text, path);
}
