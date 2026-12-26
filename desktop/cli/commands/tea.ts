// The teas and their steep times: what the Teas editor does. Teas and steeps are numbered from 1.
import { addSteep, addTea, duplicateTea, formatSeconds, freeName, moveTea, readTeas, removeSteep, removeTea, type Tea, teaTitle } from "../../shared/edits/teas";
import { parsedValue, writeValue } from "../../shared/edits/values";
import { type ArgSpec, type Command, type CommandContext, defineCommand, type FlagSpec } from "../command";
import { editDoc, editText, type EditResult, NO_CHECK_FLAG, store } from "../doc";
import { failed, notFound, usageError } from "../errors";
import { changedResult, confirmed, numberList, position, readValue } from "./editing";

const TEA: ArgSpec = { name: "tea", description: "The tea's name, or its number in 'tea list'", required: true };
const FIELDS: readonly FlagSpec[] = [
  { name: "name", type: "string", description: "The tea's name" },
  { name: "temp", type: "number", description: "Water temperature in °C" },
  { name: "steeps", type: "string", description: "Steep times in seconds, such as 60,90,120" },
];

function teasIn(value: unknown): Tea[] {
  const teas = readTeas(value);
  if (!teas) throw failed("The list of teas can't be read: the file's teas entry is not a list.");
  return teas;
}

/** The position from 0 of the tea named by what was typed: its exact name, its number, or its name in any case. */
function teaIndex(teas: readonly Tea[], typed: string): number {
  const exact = teas.findIndex((t) => t.name === typed);
  if (exact >= 0) return exact;
  if (/^\d+$/.test(typed)) return position(typed, teas.length, "tea");
  const same = teas.flatMap((t, i) => (t.name.toLowerCase() === typed.toLowerCase() ? [i] : []));
  if (same.length === 1) return same[0];
  if (same.length > 1) throw usageError(`More than one tea is called '${typed}'. Use its number from 'tea list'.`);
  throw notFound(`There is no tea '${typed}'. The teas are: ${teas.map(teaTitle).join(", ") || "(none)"}.`);
}

const shown = (tea: Tea, index: number) => ({
  number: index + 1,
  name: tea.name,
  temp: tea.temp ?? null,
  steeps: tea.steeps ?? [],
  steepTimes: (tea.steeps ?? []).map(formatSeconds),
});
type Shown = ReturnType<typeof shown>;

const describe = (t: Shown): string => [
  `${t.number}. ${t.name || "Unnamed tea"}, ${t.temp ?? "?"} °C`,
  ...t.steeps.map((s, i) => `  Steep ${i + 1}: ${String(s)} s${t.steepTimes[i] ? ` (${t.steepTimes[i]})` : ""}`),
].join("\n");

/**
 * One change to teas.yaml. `edit` gets the text and the teas in it, and says which tea to show afterwards
 * (none after a removal).
 */
async function change(ctx: CommandContext, edit: (text: string, teas: Tea[]) => { text: string; at?: number }): Promise<EditResult & { tea: Shown | null }> {
  let tea: Shown | null = null;
  const result = await editDoc(ctx, "teas", (text) => {
    const next = edit(text, teasIn(parsedValue(text)));
    const after = next.at === undefined ? undefined : teasIn(parsedValue(next.text))[next.at];
    tea = after ? shown(after, next.at as number) : null;
    return next.text;
  });
  return { ...result, tea };
}

const changedText = (done: string) => (data: EditResult & { tea: Shown | null }): string =>
  editText(data.tea ? `${done}\n${describe(data.tea)}` : done, data);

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
  examples: ["tea-pet tea list", "tea-pet tea list --json"],
  changes: "nothing",
  run: async (ctx) => teasIn(await readValue(ctx, "teas")).map(shown),
});

const show = defineCommand({
  name: "tea show",
  summary: "Show one tea and its steep times.",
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
  details: "A name another tea already has gets a number after it.",
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet tea add --name Sencha --temp 75 --steeps 60,30,90"],
  changes: "content",
  run: (ctx) => change(ctx, (text, teas) => {
    const name = ctx.flags.string("name");
    const at = teas.length;
    return { text: writeFields(ctx, addTea(text), at, name === undefined ? undefined : freeName(teas, name)), at };
  }),
  text: changedText("Added."),
});

const set = defineCommand({
  name: "tea set",
  summary: "Change a tea's name, temperature or steep times.",
  args: [TEA],
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet tea set Oolong --temp 90", "tea-pet tea set 1 --steeps 20,25,35"],
  changes: "content",
  run: (ctx) => {
    if (FIELDS.every((f) => ctx.flags.string(f.name) === undefined)) throw usageError("Say what to change: --name, --temp or --steeps.");
    return change(ctx, (text, teas) => {
      const at = teaIndex(teas, ctx.args.required("tea"));
      return { text: writeFields(ctx, text, at, ctx.flags.string("name")), at };
    });
  },
  text: changedText("Saved."),
});

const remove = defineCommand({
  name: "tea remove",
  summary: "Remove a tea.",
  args: [TEA],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet tea remove Sencha --yes"],
  changes: "content",
  destructive: true,
  run: async (ctx) => {
    const teas = teasIn(await readValue(ctx, "teas"));
    const at = teaIndex(teas, ctx.args.required("tea"));
    const removed = teaTitle(teas[at]);
    await confirmed(ctx, `Remove ${removed}?`);
    const result = await change(ctx, (text, now) => {
      if (now[at]?.name !== teas[at].name) throw failed("The teas have changed meanwhile. Try again.");
      return { text: removeTea(text, at) };
    });
    return { ...result, removed };
  },
  text: (data) => editText(`Removed ${data.removed}.`, data),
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
  run: (ctx) => change(ctx, (text, teas) => {
    const at = teaIndex(teas, ctx.args.required("tea"));
    return { text: removeSteep(text, at, position(ctx.args.required("steep"), teas[at].steeps?.length ?? 0, "steep")), at };
  }),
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
    if (!own) return changedResult(ctx, "teas", false);
    await confirmed(ctx, "Put back the original teas? All your changes to the teas are lost.");
    const { resetContent } = await import("../../electron/features/engine/contentEdit");
    await resetContent(content, "teas");
    return changedResult(ctx, "teas", true);
  },
  text: (data) => editText("The teas are back to the original ones.", data),
});

export const commands: readonly Command[] = [list, show, add, set, remove, move, duplicate, steepAdd, steepSet, steepRemove, reset];
