// One value of an item's file, by key path.
import { parsedValue, typedNumber, valueIn, writeValue } from "../../../shared/edits/values";
import { type KeyPath, removeItem, removeKey } from "../../../shared/yaml";
import { defineCommand } from "../../command";
import { NO_CHECK_FLAG, editDoc, editText, findItem, store } from "../../doc";
import { failed, notFound, usageError } from "../../errors";
import { ITEM_ARG, itemOf, keyPathOf } from "./shared";

const KEY_ARG = { name: "key", description: "Key path, such as teas[0].temp_c or animations.idle.fps", required: true } as const;

export const get = defineCommand({
  name: "content get",
  summary: "Show one value from an item's file.",
  details: "The key path is written as the checker's messages write it. Lists count from 0.",
  args: [ITEM_ARG, KEY_ARG],
  examples: ["tea-pet content get teas teas[0].temp_c", "tea-pet content get pet:sprout animations.idle"],
  changes: "nothing",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const key = ctx.args.required("key");
    const path = keyPathOf(key);
    await findItem(ctx, id);
    const { text } = await (await store(ctx)).read(id);
    let value: unknown;
    try {
      value = valueIn(parsedValue(text), path);
    } catch {
      throw failed(`${id} could not be read because its file has a mistake. Run 'tea-pet content validate'.`);
    }
    if (value === undefined) throw notFound(`${id} has nothing at ${key}.`);
    return { item: id, path: key, value };
  },
  text: ({ value }) => (value !== null && typeof value === "object" ? JSON.stringify(value, null, 2) : String(value)),
});

/** What the typed word is stored as: it follows the kind of value that is there, so a name such as 12 stays text. */
function stored(typed: string, before: unknown, asText: boolean): unknown {
  if (asText || typeof before === "string") return typed;
  if ((typeof before === "boolean" || before === undefined) && (typed === "true" || typed === "false")) return typed === "true";
  return typedNumber(typed);
}

function removed(text: string, path: KeyPath): string {
  if (valueIn(parsedValue(text), path) === undefined) return text;
  const last = path[path.length - 1];
  return typeof last === "number" ? removeItem(text, path.slice(0, -1), last) : removeKey(text, path);
}

export const set = defineCommand({
  name: "content set",
  summary: "Change one value in an item's file.",
  details: "Comments and everything else in the file stay as they are. A value that is a number stays a number and "
    + "text stays text. For a new key, a number or true/false is stored as such; --as-text stores it as text. "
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
    let value: unknown = null;
    const result = await editDoc(ctx, id, (text) => {
      if (typed === undefined) return removed(text, path);
      const before = valueIn(parsedValue(text), path);
      if (before !== null && typeof before === "object") {
        throw usageError(`${key} holds a list or a group, not one value. Name a value inside it, or use content write.`);
      }
      value = stored(typed, before, ctx.flags.boolean("as-text"));
      return writeValue(text, path, value);
    });
    return { ...result, path: key, value, removed: remove };
  },
  text: (data) => editText(data.removed ? `Removed ${data.path} from ${data.item}.` : `Set ${data.path} in ${data.item}.`, data),
});
