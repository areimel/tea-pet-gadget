// What the content, tea, pet and theme commands share: finding an item by what was typed, reading its document,
// the shape of an item and of a change in the results, and the duplicate, use and reset commands that pets and
// themes both have.
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { DOCUMENT, kindOf } from "../../electron/features/engine/contentRules";
import type { ContentId, ContentItem } from "../../shared/ipc/content";
import { slugFrom } from "../../shared/edits/slug";
import { parse } from "../../shared/yaml";
import { type Command, type CommandContext, defineCommand } from "../command";
import { NO_CHECK_FLAG, type EditResult, check, editText, store } from "../doc";
import { cancelled, failed, notFound, notValid, usageError } from "../errors";
import { table } from "../output";

/** The one wording for something that is not there: it lists what is. */
export const noSuch = (what: string, typed: string, all: readonly string[]) =>
  notFound(`There is no ${what} '${typed}'. ${all.length > 0 ? `The ${what}s are: ${all.join(", ")}.` : `There are no ${what}s.`}`);

export const slugOfId = (id: ContentId): string => id.slice(id.indexOf(":") + 1);

export async function findContent(ctx: CommandContext, id: ContentId): Promise<ContentItem> {
  const items = await (await store(ctx)).list();
  const found = items.find((i) => i.id === id);
  if (found) return found;
  const kind = kindOf(id);
  throw noSuch(kind, slugOfId(id), items.filter((i) => kindOf(i.id) === kind).map((i) => slugOfId(i.id)));
}

/** An item as every result names it. */
export const itemRow = (i: ContentItem) =>
  ({ item: i.id, name: i.name, origin: i.origin, inUse: i.active, shippedVersionChanged: i.stockChanged });

/** The parser's first line without its own "at line x, column y:", which is said once, in front. */
export const yamlMistake = (e: { line: number; message: string }): string =>
  `line ${e.line}: ${e.message.replace(/( at line \d+, column \d+)?[:.]?\s*$/, "")}.`;

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** What the commands need to find in each kind of file: the words for it, when it is not there. */
function missing(id: ContentId, value: unknown): string | null {
  if (!isMap(value)) return "named settings";
  const kind = kindOf(id);
  if (kind === "teas") return "teas" in value && (value.teas === null || Array.isArray(value.teas)) ? null : "list of teas (teas:)";
  if (kind === "pet") return !isMap(value.sprite) ? "picture settings (sprite:)" : "animations" in value ? null : "animations (animations:)";
  if (kind !== "theme") return null;
  if (!isMap(value.screens) || Object.keys(value.screens).length === 0) return "screens (screens:)";
  return !isMap(value.colors) ? "colours (colors:)" : isMap(value.styles) ? null : "text styles (styles:)";
}

const howBack = (id: ContentId): string => `Run 'tea-pet content show ${id}' to look at the file, or `
  + `'tea-pet content reset ${id}' to go back (which deletes an item you added).`;

/** A file of an item as data. Every read of the item's files goes through here, so a broken one is said one way. */
export function fileValue(id: ContentId, file: string, text: string): unknown {
  const result = parse(text);
  if (!result.ok) throw notValid(`${file} of ${id} cannot be read: ${yamlMistake(result)} ${howBack(id)}`);
  return result.value;
}

/** The item's document as data, with what the commands look for in it. */
export function documentValue(id: ContentId, text: string): unknown {
  const file = DOCUMENT[kindOf(id)];
  const value = fileValue(id, file, text);
  const what = missing(id, value);
  if (what) throw notValid(`${file} of ${id} has no ${what}. ${howBack(id)}`);
  return value;
}

export async function readValue(ctx: CommandContext, id: ContentId): Promise<unknown> {
  await findContent(ctx, id);
  return documentValue(id, (await (await store(ctx)).read(id)).text);
}

/** Runs a part of the engine, and ends what it says with a full stop, as the command line's messages do. */
export async function sentence<T>(run: () => T | Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof Error && !/[.!?]$/.test(e.message)) e.message += ".";
    throw e;
  }
}

/** The file or folder a command is about to write. The wrong kind of thing there is refused before any question. */
export async function outputPath(ctx: CommandContext, typed: string, wanted: "file" | "folder", flag: string): Promise<string> {
  const path = ctx.resolvePath(typed);
  const info = await stat(path).catch(() => null);
  if (wanted === "file" && (info?.isDirectory() || /[/\\]$/.test(typed))) throw usageError(`${path} is a folder. Give ${flag} a file name.`);
  if (wanted === "folder" && info && !info.isDirectory()) throw usageError(`${path} is a file. Give ${flag} a folder.`);
  return path;
}

/** As `outputPath`, for a picture: what is written is always a PNG, so the name says so. */
export async function pngPath(ctx: CommandContext, typed: string): Promise<string> {
  const path = await outputPath(ctx, typed, "file", "--out");
  if (extname(path) === "") return `${path}.png`;
  if (extname(path).toLowerCase() !== ".png") throw usageError(`The picture is saved as a PNG, so give --out a name ending in .png, not ${typed}.`);
  return path;
}

/** `typed` when it is one of `choices`, else an error that lists them. */
export function pick(typed: string, choices: readonly string[], what: string): string {
  if (choices.includes(typed)) return typed;
  const same = choices.filter((c) => c.toLowerCase() === typed.toLowerCase());
  if (same.length === 1) return same[0];
  throw noSuch(what, typed, choices);
}

/** A number as people count, from 1. Returns the position from 0. */
export function position(typed: string, count: number, what: string): number {
  const n = Number(typed);
  if (!/^\d+$/.test(typed.trim()) || n < 1 || n > count) {
    throw usageError(count === 0 ? `There are no ${what}s yet.` : `The ${what} number must be from 1 to ${count}, not '${typed}'.`);
  }
  return n - 1;
}

/** "60,90,120" as numbers. */
export function numberList(typed: string, flag: string): number[] {
  const parts = typed.split(",").map((p) => p.trim());
  if (parts.some((p) => p === "" || !Number.isFinite(Number(p)))) {
    throw usageError(`${flag} must be numbers separated by commas, such as 60,90,120.`);
  }
  return parts.map(Number);
}

export async function confirmed(ctx: CommandContext, question: string): Promise<void> {
  if (!(await ctx.confirm(question))) throw cancelled();
}

export type Kind = "pet" | "theme";

export const slugOfItem = (item: ContentItem): string => slugOfId(item.id);

export async function itemsOf(ctx: CommandContext, kind: Kind): Promise<ContentItem[]> {
  return (await (await store(ctx)).list()).filter((i) => i.id.startsWith(`${kind}:`));
}

/** A pet or theme by its folder name, "pet:<name>", or the name it is shown under. */
export async function resolveItem(ctx: CommandContext, kind: Kind, typed: string): Promise<ContentItem> {
  const items = await itemsOf(ctx, kind);
  const wanted = typed.startsWith(`${kind}:`) ? typed.slice(kind.length + 1) : typed;
  const found = items.find((i) => slugOfItem(i) === wanted);
  if (found) return found;
  const named = items.filter((i) => i.name.toLowerCase() === wanted.toLowerCase());
  if (named.length === 1) return named[0];
  if (named.length > 1) throw usageError(`More than one ${kind} is called '${typed}'. Use one of these: ${items.map(slugOfItem).join(", ")}.`);
  throw noSuch(kind, typed, items.map(slugOfItem));
}

export const listItems = async (ctx: CommandContext, kind: Kind) =>
  (await itemsOf(ctx, kind)).map((i) => ({ ...itemRow(i), [kind]: slugOfItem(i) }));

/** The people's form of `pet list` and `theme list`. */
export function listText(kind: Kind, rows: Awaited<ReturnType<typeof listItems>>): string {
  return table([
    [kind === "pet" ? "Pet" : "Theme", "Name", "Origin", "In use"],
    ...rows.map((r) => [slugOfId(r.item), r.name, originText(r), r.inUse ? "yes" : "no"]),
  ]).join("\n");
}

export const originText = (r: { origin: string; shippedVersionChanged: boolean }): string =>
  r.shippedVersionChanged ? `${r.origin} (the shipped version changed)` : r.origin;

/** The result of a change that is not a text edit: checked unless --no-check. */
export async function changedResult(ctx: CommandContext, item: ContentId, changed: boolean): Promise<EditResult> {
  const skip = ctx.flags.boolean(NO_CHECK_FLAG.name);
  return { item, changed, check: changed && !skip ? await check(ctx) : null };
}

/** duplicate, use and reset for one kind, as the app's picker above the pet and theme editors. */
export function itemCommands(kind: Kind): Command[] {
  const arg = { name: kind, description: `The ${kind}'s name, as '${kind} list' shows it`, required: true };
  const duplicate = defineCommand({
    name: `${kind} duplicate`,
    summary: `Make a copy of a ${kind} to change.`,
    args: [arg, { name: "new-name", description: "The name of the copy", required: true }],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} duplicate sprout "My ${kind}"`],
    changes: "content",
    run: async (ctx) => {
      const from = await resolveItem(ctx, kind, ctx.args.required(kind));
      const slug = slugFrom(ctx.args.required("new-name"));
      if (!slug) throw usageError("Start the new name with a letter.");
      if ((await itemsOf(ctx, kind)).some((i) => slugOfItem(i) === slug)) throw failed(`There is already a ${kind} called ${slug}.`);
      await readValue(ctx, from.id);
      const { duplicateContent } = await import("../../electron/features/engine/contentEdit");
      const id = await sentence(async () => duplicateContent(await store(ctx), from.id, slug));
      const name = (await findContent(ctx, id)).name;
      return { ...await changedResult(ctx, id, true), [kind]: slug, from: from.id, name };
    },
    text: (data) => editText(`Made a copy called ${data.item}.`, data),
  });
  const use = defineCommand({
    name: `${kind} use`,
    summary: `Choose the ${kind} that goes on the device at the next build.`,
    args: [arg],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} use sprout`],
    changes: "content",
    run: async (ctx) => {
      const item = await resolveItem(ctx, kind, ctx.args.required(kind));
      if (!item.active) {
        const { setActiveContent } = await import("../../electron/features/engine/contentEdit");
        await setActiveContent(await store(ctx), item.id);
      }
      return { ...await changedResult(ctx, item.id, !item.active), [kind]: slugOfItem(item), inUse: true };
    },
    text: (data) => (data.changed ? editText(`${data.item} is used the next time you build.`, data) : `A build already uses ${data.item}.`),
  });
  const reset = defineCommand({
    name: `${kind} reset`,
    summary: `Undo your changes to a ${kind}; one you made yourself is deleted.`,
    args: [arg],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} reset sprout --yes`],
    changes: "content",
    destructive: true,
    run: async (ctx) => {
      const item = await resolveItem(ctx, kind, ctx.args.required(kind));
      const name = { [kind]: slugOfItem(item) };
      if (item.origin === "stock") return { ...await changedResult(ctx, item.id, false), ...name, deleted: false };
      const deleted = item.origin === "added";
      await confirmed(ctx, deleted ? `Delete ${item.name} for good?` : `Reset ${item.name} to the original? Your changes to it are lost.`);
      const { resetContent } = await import("../../electron/features/engine/contentEdit");
      await resetContent(await store(ctx), item.id);
      return { ...await changedResult(ctx, item.id, true), ...name, deleted };
    },
    text: (data) => editText(data.deleted ? `Deleted ${data.item}.` : `${data.item} is back to the original.`, data),
  });
  return [duplicate, use, reset];
}
