// What the tea, pet and theme commands share: finding an item by what was typed, reading its document, the
// result of a change, and the duplicate, use and reset commands that pets and themes both have.
import type { ContentId, ContentItem } from "../../shared/ipc/content";
import { slugFrom } from "../../shared/edits/slug";
import { parsedValue } from "../../shared/edits/values";
import { type Command, type CommandContext, defineCommand } from "../command";
import { NO_CHECK_FLAG, type EditResult, check, editText, findItem, store } from "../doc";
import { cancelled, failed, notFound, usageError } from "../errors";

/** An item's document as data. */
export async function readValue(ctx: CommandContext, id: ContentId): Promise<unknown> {
  const content = await store(ctx);
  await findItem(ctx, id);
  const doc = await content.read(id);
  try {
    return parsedValue(doc.text);
  } catch (e) {
    throw failed(`The file of ${id} has a mistake in it: ${(e as Error).message}`);
  }
}

/** `typed` when it is one of `choices`, else an error that lists them. */
export function pick(typed: string, choices: readonly string[], what: string): string {
  if (choices.includes(typed)) return typed;
  const same = choices.filter((c) => c.toLowerCase() === typed.toLowerCase());
  if (same.length === 1) return same[0];
  throw notFound(`There is no ${what} '${typed}'. Choose one of: ${choices.join(", ") || "(none)"}.`);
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

export const slugOfItem = (item: ContentItem): string => item.id.slice(item.id.indexOf(":") + 1);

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
  const all = items.map(slugOfItem).join(", ");
  if (named.length > 1) throw usageError(`More than one ${kind} is called '${typed}'. Use one of these: ${all}.`);
  throw notFound(`There is no ${kind} '${typed}'. The ${kind}s are: ${all}.`);
}

export const listItems = async (ctx: CommandContext, kind: Kind) => (await itemsOf(ctx, kind)).map((i) => ({
  [kind]: slugOfItem(i), name: i.name, origin: i.origin, inUse: i.active, originalUpdated: i.stockChanged,
}));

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
      const { duplicateContent } = await import("../../electron/features/engine/contentEdit");
      const id = await duplicateContent(await store(ctx), from.id, slug);
      return { ...await changedResult(ctx, id, true), [kind]: slug };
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
      return changedResult(ctx, item.id, !item.active);
    },
    text: (data) => editText(`${data.item} is used the next time you build.`, data),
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
      const deleted = item.origin === "added";
      if (item.origin === "stock") return { ...await changedResult(ctx, item.id, false), deleted };
      await confirmed(ctx, deleted ? `Delete ${item.name} for good?` : `Reset ${item.name} to the original? Your changes to it are lost.`);
      const { resetContent } = await import("../../electron/features/engine/contentEdit");
      await resetContent(await store(ctx), item.id);
      return { ...await changedResult(ctx, item.id, true), deleted };
    },
    text: (data) => editText(data.deleted ? `Deleted ${data.item}.` : `${data.item} is back to the original.`, data),
  });
  return [duplicate, use, reset];
}
