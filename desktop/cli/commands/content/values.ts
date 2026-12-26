// One value of an item's file, by key path.
import { typedNumber, valueIn, writeValue } from "../../../shared/edits/values";
import { type KeyPath, removeItem, removeKey } from "../../../shared/yaml";
import { defineCommand } from "../../command";
import { NO_CHECK_FLAG, editDoc, editText, findContent, store } from "../../doc";
import { notFound, usageError } from "../../errors";
import { fileValue } from "../editing";
import { ITEM_ARG, itemOf, keyPathOf } from "./shared";

const KEY_ARG = { name: "key", description: "Key path, such as teas[0].temp_c or animations.idle.fps", required: true } as const;

export const get = defineCommand({
  name: "content get",
  summary: "Show one value from an item's file.",
  details: "The key path is written as the checker's messages write it. Lists count from 0 in a key path, so the "
    + "first tea is teas[0]; the tea and theme element commands count from 1.",
  args: [ITEM_ARG, KEY_ARG],
  examples: ["tea-pet content get teas teas[0].temp_c", "tea-pet content get pet:sprout animations.idle"],
  changes: "nothing",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const key = ctx.args.required("key");
    const path = keyPathOf(key);
    const { document } = await findContent(ctx, id);
    const { text } = await (await store(ctx)).read(id);
    const value = valueIn(fileValue(id, document, text), path);
    if (value === undefined) throw notFound(`${id} has nothing at ${key}.`);
    return { item: id, key, value };
  },
  text: ({ value }) => (value !== null && typeof value === "object" ? JSON.stringify(value, null, 2) : String(value)),
});

/** What the typed word is stored as: it follows the kind of value that is there, so a name such as 12 stays text. */
function stored(typed: string, before: unknown, asText: boolean): unknown {
  if (asText || typeof before === "string") return typed;
  if ((typeof before === "boolean" || before === undefined) && (typed === "true" || typed === "false")) return typed === "true";
  return typedNumber(typed);
}

/** A number or true/false stays what it is: other words would change the kind of value the file holds. */
function sameKind(key: string, typed: string, before: unknown): void {
  if (typeof before === "number" && typeof typedNumber(typed) !== "number") {
    throw usageError(`${key} holds a number, not '${typed}'. Add --as-text to store it as text anyway.`);
  }
  if (typeof before === "boolean" && typed !== "true" && typed !== "false") {
    throw usageError(`${key} holds true or false, not '${typed}'. Add --as-text to store it as text anyway.`);
  }
}

function removed(value: unknown, text: string, path: KeyPath): string {
  if (valueIn(value, path) === undefined) return text;
  const last = path[path.length - 1];
  return typeof last === "number" ? removeItem(text, path.slice(0, -1), last) : removeKey(text, path);
}

export const set = defineCommand({
  name: "content set",
  summary: "Change one value in an item's file.",
  details: "Comments and everything else in the file stay as they are. A value that is a number stays a number and "
    + "text stays text; other words for a number or true/false are refused. For a new key, a number or true/false is stored as such; --as-text stores it as text. "
    + "--remove takes an optional key, or one list entry, out of the file.",
  args: [ITEM_ARG, KEY_ARG, { name: "value", description: "The new value (leave it out with --remove)" }],
  flags: [
    { name: "remove", type: "boolean", description: "Take the key out of the file" },
    { name: "as-text", type: "boolean", description: "Store the value as text even if it looks like a number" },
    NO_CHECK_FLAG,
  ],
  examples: [
    "tea-pet content set teas teas[0].temp_c 75",
    "tea-pet content set pet:sprout states.brewing.motion pace",
    "tea-pet content set pet:sprout states.tea_ready.motion --remove",
  ],
  changes: "content",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const key = ctx.args.required("key");
    const path = keyPathOf(key);
    const typed = ctx.args.string("value");
    const remove = ctx.flags.boolean("remove");
    if (remove === (typed !== undefined)) throw usageError("Give either a value or --remove.");
    const { document } = await findContent(ctx, id);
    let value: unknown = null;
    let keyRemoved = false;
    const result = await editDoc(ctx, id, (text) => {
      const data = fileValue(id, document, text);
      if (typed === undefined) {
        const next = removed(data, text, path);
        keyRemoved = next !== text;
        return next;
      }
      const before = valueIn(data, path);
      if (before !== null && typeof before === "object") {
        throw usageError(`${key} holds a list or a group, not one value. Name a value inside it, or use content write.`);
      }
      if (!ctx.flags.boolean("as-text")) sameKind(key, typed, before);
      value = stored(typed, before, ctx.flags.boolean("as-text"));
      return writeValue(text, path, value);
    });
    return { ...result, key, value, keyRemoved };
  },
  text: (data) => editText(data.keyRemoved ? `Removed ${data.key} from ${data.item}.` : `Set ${data.key} in ${data.item}.`, data),
});
