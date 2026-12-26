// The teas and their steep times: what the Teas editor does. Teas and steeps are numbered from 1.
import { addSteep, addTea, duplicateTea, formatSeconds, freeName, moveTea, readTeas, removeSteep, removeTea, type Tea, teaTitle } from "../../shared/edits/teas";
import { writeValue } from "../../shared/edits/values";
import { type ArgSpec, type Command, type CommandContext, defineCommand, type FlagSpec } from "../command";
import { editDoc, editText, type EditResult, NO_CHECK_FLAG, store } from "../doc";
import { failed, usageError } from "../errors";
import { changedResult, confirmed, documentValue, noSuch, numberList, position, readValue } from "./editing";

const TEA: ArgSpec = { name: "tea", description: "The tea's name, or its number in 'tea list'", required: true };
const FIELDS: readonly FlagSpec[] = [
  { name: "name", type: "string", description: "The tea's name" },
  { name: "temp", type: "number", description: "Water temperature in °C (temp_c in the file, tempC in results)" },
  { name: "steeps", type: "string", description: "Steep times in seconds, such as 60,90,120" },
];

/** `documentValue` has already refused a file without a list. */
const teasIn = (value: unknown): Tea[] => readTeas(value) ?? [];

const NUMBERS = "Teas and steeps count from 1 here; key paths (content get and set) count from 0, so tea 1 is teas[0].";
const TEMP = "The temperature is tempC in results and temp_c in the file.";

/** The position from 0 of the tea named by what was typed: its exact name, its number, or its name in any case. */
function teaIndex(teas: readonly Tea[], typed: string): number {
  const exact = teas.findIndex((t) => t.name === typed);
  if (exact >= 0) return exact;
  if (/^\d+$/.test(typed)) return position(typed, teas.length, "tea");
  const same = teas.flatMap((t, i) => (t.name.toLowerCase() === typed.toLowerCase() ? [i] : []));
  if (same.length === 1) return same[0];
  if (same.length > 1) throw usageError(`More than one tea is called '${typed}'. Use its number from 'tea list'.`);
  throw noSuch("tea", typed, teas.map(teaTitle));
}

const shown = (tea: Tea, index: number) => ({
  number: index + 1,
  name: tea.name,
  tempC: tea.temp ?? null,
  steeps: tea.steeps ?? [],
  steepTimes: (tea.steeps ?? []).map(formatSeconds),
});
type Shown = ReturnType<typeof shown>;

const describe = (t: Shown): string => [
  `${t.number}. ${t.name || "Unnamed tea"}, ${t.tempC ?? "?"} °C`,
  ...t.steeps.map((s, i) => `  Steep ${i + 1}: ${String(s)} s${t.steepTimes[i] ? ` (${t.steepTimes[i]})` : ""}`),
].join("\n");

/**
 * One change to teas.yaml. `edit` gets the text and the teas in it, and says which tea to show afterwards
 * (none after a removal).
 */
async function change(ctx: CommandContext, edit: (text: string, teas: Tea[]) => { text: string; at?: number }): Promise<EditResult & { tea?: Shown }> {
  let tea: Shown | undefined;
  const result = await editDoc(ctx, "teas", (text) => {
    const next = edit(text, teasIn(documentValue("teas", text)));
    const after = next.at === undefined ? undefined : teasIn(documentValue("teas", next.text))[next.at];
    tea = after ? shown(after, next.at as number) : undefined;
    return next.text;
  });
  return tea ? { ...result, tea } : result;
}

const changedText = (done: string) => (data: EditResult & { tea?: Shown }): string =>
  editText(data.tea ? `${done}\n${describe(data.tea)}` : done, data);

/** --name, refused when empty: a tea without a name is a mistake in any list of rules. */
function nameFlag(ctx: CommandContext): string | undefined {
  const name = ctx.flags.string("name");
  if (name !== undefined && !name.trim()) throw usageError("The tea needs a name.");
  return name;
}

/** The fields given as --name, --temp and --steeps, written into tea `i`. */
function writeFields(ctx: CommandContext, text: string, i: number, name: string | undefined): string {
  const temp = ctx.flags.number("temp");
  const steeps = ctx.flags.string("steeps");
  let out = text;
  if (name !== undefined) out = writeValue(out, ["teas", i, "name"], name);
  if (temp !== undefined) out = writeValue(out, ["teas", i, "temp_c"], temp);
  if (steeps !== undefined) out = writeValue(out, ["teas", i, "steeps"], numberList(steeps, "--steeps"));
  return out;
}

const list = defineCommand({
  name: "tea list",
  summary: "List the teas in the order the device shows them.",
  details: `${NUMBERS} ${TEMP}`,
  examples: ["tea-pet tea list", "tea-pet tea list --json"],
  changes: "nothing",
  run: async (ctx) => teasIn(await readValue(ctx, "teas")).map(shown),
});

const show = defineCommand({
  name: "tea show",
  summary: "Show one tea and its steep times.",
  details: `${NUMBERS} ${TEMP}`,
  args: [TEA],
  examples: ["tea-pet tea show Oolong", "tea-pet tea show 3"],
  changes: "nothing",
  run: async (ctx) => {
    const teas = teasIn(await readValue(ctx, "teas"));
    const i = teaIndex(teas, ctx.args.required("tea"));
    return shown(teas[i], i);
  },
  text: describe,
});

const add = defineCommand({
  name: "tea add",
  summary: "Add a tea at the end of the list.",
  details: "Without options it adds a tea called \"New tea\" with a starting temperature and one steep, to change with 'tea set'. "
    + "A name another tea already has gets a number after it.",
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet tea add --name Sencha --temp 75 --steeps 60,30,90"],
  changes: "content",
  run: (ctx) => {
    const name = nameFlag(ctx);
    return change(ctx, (text, teas) => {
      const at = teas.length;
      return { text: writeFields(ctx, addTea(text), at, name === undefined ? undefined : freeName(teas, name)), at };
    });
  },
  text: changedText("Added."),
});

const set = defineCommand({
  name: "tea set",
  summary: "Change a tea's name, temperature or steep times.",
  details: TEMP,
  args: [TEA],
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet tea set Oolong --temp 90", "tea-pet tea set 1 --steeps 20,25,35"],
  changes: "content",
  run: (ctx) => {
    if (FIELDS.every((f) => ctx.flags.string(f.name) === undefined)) throw usageError("Say what to change: --name, --temp or --steeps.");
    const name = nameFlag(ctx);
    return change(ctx, (text, teas) => {
      const at = teaIndex(teas, ctx.args.required("tea"));
      return { text: writeFields(ctx, text, at, name), at };
    });
  },
  text: changedText("Saved."),
});

const remove = defineCommand({
  name: "tea remove",
  summary: "Remove a tea.",
  args: [TEA],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea remove Black --yes"],
  changes: "content",
  destructive: true,
  run: async (ctx) => {
    const teas = teasIn(await readValue(ctx, "teas"));
    const at = teaIndex(teas, ctx.args.required("tea"));
    const removed = shown(teas[at], at);
    await confirmed(ctx, `Remove ${teaTitle(teas[at])}?`);
    const result = await change(ctx, (text, now) => {
      if (now[at]?.name !== teas[at].name) throw failed("The teas have changed meanwhile. Try again.");
      return { text: removeTea(text, at) };
    });
    return { ...result, removed };
  },
  text: (data) => editText(`Removed ${data.removed.name || "Unnamed tea"}.`, data),
});

const move = defineCommand({
  name: "tea move",
  summary: "Move a tea to another place in the list.",
  args: [TEA, { name: "position", description: "Its new number, from 1", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea move Oolong 1"],
  changes: "content",
  run: (ctx) => change(ctx, (text, teas) => {
    const from = teaIndex(teas, ctx.args.required("tea"));
    const at = position(ctx.args.required("position"), teas.length, "tea");
    return { text: from === at ? text : moveTea(text, from, at), at };
  }),
  text: changedText("Moved."),
});

const duplicate = defineCommand({
  name: "tea duplicate",
  summary: "Copy a tea; the copy goes right after it.",
  args: [TEA],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea duplicate Oolong"],
  changes: "content",
  run: (ctx) => change(ctx, (text, teas) => {
    const i = teaIndex(teas, ctx.args.required("tea"));
    return { text: duplicateTea(text, i), at: i + 1 };
  }),
  text: changedText("Copied."),
});

const steepNumber: ArgSpec = { name: "steep", description: "The steep's number, from 1", required: true };

const steepAdd = defineCommand({
  name: "tea steep add",
  summary: "Add a steep after a tea's last one.",
  args: [TEA],
  flags: [{ name: "seconds", type: "number", description: "How long; left out, the last steep's time" }, NO_CHECK_FLAG],
  examples: ["tea-pet tea steep add Oolong --seconds 90"],
  changes: "content",
  run: (ctx) => change(ctx, (text, teas) => {
    const at = teaIndex(teas, ctx.args.required("tea"));
    const count = teas[at].steeps?.length ?? 0;
    const seconds = ctx.flags.number("seconds");
    const added = addSteep(text, at);
    return { text: seconds === undefined ? added : writeValue(added, ["teas", at, "steeps", count], seconds), at };
  }),
  text: changedText("Added a steep."),
});

const steepSet = defineCommand({
  name: "tea steep set",
  summary: "Change the time of one steep.",
  args: [TEA, steepNumber, { name: "seconds", description: "How long, in seconds", required: true, type: "number" }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea steep set Oolong 2 25"],
  changes: "content",
  run: (ctx) => change(ctx, (text, teas) => {
    const at = teaIndex(teas, ctx.args.required("tea"));
    const i = position(ctx.args.required("steep"), teas[at].steeps?.length ?? 0, "steep");
    return { text: writeValue(text, ["teas", at, "steeps", i], ctx.args.number("seconds")), at };
  }),
  text: changedText("Saved."),
});

const steepRemove = defineCommand({
  name: "tea steep remove",
  summary: "Remove one steep from a tea.",
  args: [TEA, steepNumber],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea steep remove Oolong 7"],
  changes: "content",
  run: async (ctx) => {
    let removed: { steep: number; seconds: unknown } | null = null;
    const result = await change(ctx, (text, teas) => {
      const at = teaIndex(teas, ctx.args.required("tea"));
      const i = position(ctx.args.required("steep"), teas[at].steeps?.length ?? 0, "steep");
      removed = { steep: i + 1, seconds: teas[at].steeps?.[i] };
      return { text: removeSteep(text, at, i), at };
    });
    return { ...result, removed: removed as { steep: number; seconds: unknown } | null };
  },
  text: changedText("Removed the steep."),
});

const reset = defineCommand({
  name: "tea reset",
  summary: "Put back the teas the app came with.",
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea reset --yes"],
  changes: "content",
  destructive: true,
  run: async (ctx) => {
    const content = await store(ctx);
    const own = (await content.list()).some((i) => i.id === "teas" && i.origin !== "stock");
    if (!own) return { ...await changedResult(ctx, "teas", false), deleted: false };
    await confirmed(ctx, "Put back the original teas? All your changes to the teas are lost.");
    const { resetContent } = await import("../../electron/features/engine/contentEdit");
    await resetContent(content, "teas");
    return { ...await changedResult(ctx, "teas", true), deleted: false };
  },
  text: (data) => editText("The teas are back to the original ones.", data),
});

export const commands: readonly Command[] = [list, show, add, set, remove, move, duplicate, steepAdd, steepSet, steepRemove, reset];
