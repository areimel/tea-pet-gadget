// What the content, tea, pet and theme commands share: finding an item by what was typed, reading its document,
// the shape of an item and of a change in the results, and the duplicate, use and reset commands that pets and
// themes both have.
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { DOCUMENT, isFolderItem, kindOf, nameFromSlug } from "../../electron/features/engine/contentRules";
import { type ContentId, type ContentItem, isContentSlug } from "../../shared/ipc/content";
import { slugFrom } from "../../shared/edits/slug";
import { parse } from "../../shared/yaml";
import { type Command, type CommandContext, defineCommand } from "../command";
import { confirmed } from "../context";
import { NO_CHECK_FLAG, checkAfter, editText, findContent, noSuch, slugOfId, store } from "../doc";
import { failed, notValid, usageError } from "../errors";
import { table } from "../output";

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

/** The pet or theme named by the command's argument, with its document as data. */
export async function openItem(ctx: CommandContext, kind: Kind) {
  const item = await resolveItem(ctx, kind, ctx.args.required(kind));
  return { id: item.id, slug: slugOfItem(item), item, value: await readValue(ctx, item.id) };
}

/** A pet's or theme's result also names it under "pet" or "theme". */
const named = (id: ContentId) => (isFolderItem(id) ? { [kindOf(id)]: slugOfId(id) } : {});

/** Back to the shipped version, or deletes an item the person added. */
export async function resetItem(ctx: CommandContext, id: ContentId) {
  const item = await findContent(ctx, id);
  const changed = item.origin !== "stock";
  const deleted = item.origin === "added";
  if (changed) {
    await confirmed(ctx, deleted
      ? `Delete ${item.name} (${id})? It cannot be brought back.`
      : `Throw away your changes to ${item.name} (${id}) and go back to the shipped version?`);
    const { resetContent } = await import("../../electron/features/engine/contentEdit");
    await resetContent(await store(ctx), id);
  }
  return { item: id, ...named(id), changed, deleted, check: await checkAfter(ctx, changed) };
}

export const resetText = (data: Awaited<ReturnType<typeof resetItem>>): string =>
  editText(data.deleted ? `Deleted ${data.item}.` : `${data.item} is back to the shipped version.`, data);

export async function duplicateItem(ctx: CommandContext, from: ContentId, typed: string) {
  const slug = isContentSlug(typed) ? typed : slugFrom(typed);
  if (!slug) throw usageError(`'${typed}' cannot be used as a name. Use letters and digits, starting with a letter.`);
  await findContent(ctx, from);
  if (!isFolderItem(from)) throw usageError("Only a pet or a theme can be copied.");
  const kind = kindOf(from) as Kind;
  if ((await itemsOf(ctx, kind)).some((i) => slugOfItem(i) === slug)) throw failed(`There is already a ${kind} called ${slug}.`);
  await readValue(ctx, from);
  const { duplicateContent } = await import("../../electron/features/engine/contentEdit");
  const item = await duplicateContent(await store(ctx), from, slug);
  return { item, ...named(item), from, name: nameFromSlug(slug), changed: true, check: await checkAfter(ctx, true) };
}

export const duplicateText = (data: Awaited<ReturnType<typeof duplicateItem>>): string =>
  editText(`Copied ${data.from} to ${data.item}.`, data);

/** Makes a pet or theme the one a build uses. */
export async function useItem(ctx: CommandContext, id: ContentId) {
  const item = await findContent(ctx, id);
  if (!isFolderItem(id)) throw usageError("Only a pet or a theme can be chosen. The teas and title cards are always used.");
  const changed = !item.active;
  if (changed) {
    const { setActiveContent } = await import("../../electron/features/engine/contentEdit");
    await setActiveContent(await store(ctx), id);
  }
  return { item: id, ...named(id), inUse: true, changed, check: await checkAfter(ctx, changed) };
}

export const useText = (data: Awaited<ReturnType<typeof useItem>>): string =>
  (data.changed ? editText(`A build now uses ${data.item}.`, data) : `A build already uses ${data.item}.`);

/** duplicate, use and reset for one kind, as the app's picker above the pet and theme editors. */
export function itemCommands(kind: Kind): Command[] {
  const arg = { name: kind, description: `The ${kind}'s name, as '${kind} list' shows it`, required: true };
  const idOf = async (ctx: CommandContext) => (await resolveItem(ctx, kind, ctx.args.required(kind))).id;
  const duplicate = defineCommand({
    name: `${kind} duplicate`,
    summary: `Make a copy of a ${kind} to change.`,
    args: [arg, { name: "new-name", description: "The name of the copy", required: true }],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} duplicate sprout "My ${kind}"`],
    changes: "content",
    run: async (ctx) => duplicateItem(ctx, await idOf(ctx), ctx.args.required("new-name")),
    text: duplicateText,
  });
  const use = defineCommand({
    name: `${kind} use`,
    summary: `Choose the ${kind} that goes on the device at the next build.`,
    args: [arg],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} use sprout`],
    changes: "content",
    run: async (ctx) => useItem(ctx, await idOf(ctx)),
    text: useText,
  });
  const reset = defineCommand({
    name: `${kind} reset`,
    summary: `Undo your changes to a ${kind}; one you made yourself is deleted.`,
    args: [arg],
    flags: [NO_CHECK_FLAG],
    examples: [`tea-pet ${kind} reset sprout --yes`],
    changes: "content",
    destructive: true,
    run: async (ctx) => resetItem(ctx, await idOf(ctx)),
    text: resetText,
  });
  return [duplicate, use, reset];
}
