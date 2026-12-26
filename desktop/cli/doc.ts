// What the content commands share: finding an item, changing its document the way the app's editors do (read,
// one pure text edit, write against the revision that was read), and the check that follows a change.
import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { YamlEditError } from "../shared/yaml";
import { type ContentId, type ContentItem, type ImageWrite, type ValidationResult, isContentId } from "../shared/ipc/content";
import type { CommandContext, FlagSpec } from "./command";
import { useEngine } from "./engine";
import { busy, failed, notFound, usageError } from "./errors";

/** Declare this on every command that changes content. */
export const NO_CHECK_FLAG: FlagSpec = {
  name: "no-check", type: "boolean", description: "Do not check the content after the change (faster when making several)",
};

export interface CheckSummary {
  /** False when the checking tools are not installed yet (`tea-pet tools install basic`). */
  ran: boolean;
  /** Null when the check did not run: nothing is known about the content. */
  ok: boolean | null;
  problems: { item: string | null; file: string; where: string; message: string }[];
  warnings: string[];
}

export interface EditResult { item: ContentId; changed: boolean; check: CheckSummary | null }

export const summarise = (r: ValidationResult): CheckSummary => ({
  ran: r.ran, ok: r.ran ? r.ok : null, warnings: r.warnings,
  problems: r.errors.map((e) => ({ item: e.contentId, file: e.file, where: e.keyPath, message: e.message })),
});

/** The store, with the engine started for this command. */
export async function store(ctx: CommandContext) {
  await useEngine(ctx);
  return (await import("../electron/features/engine/workspace")).contentStore();
}

/** "teas", "title", "pet:<name>" or "theme:<name>"; `kind` lets `pet` and `theme` commands take the bare name. */
export function contentId(text: string, kind?: "pet" | "theme"): ContentId {
  const id = kind && !text.includes(":") ? `${kind}:${text}` : text;
  if (!isContentId(id) || (kind && !id.startsWith(`${kind}:`))) {
    throw usageError(kind ? `'${text}' is not a ${kind}'s name.` : `'${text}' is not an item. Use teas, title, pet:<name> or theme:<name>.`);
  }
  return id;
}

export async function findItem(ctx: CommandContext, id: ContentId): Promise<ContentItem> {
  const items = await (await store(ctx)).list();
  const item = items.find((i) => i.id === id);
  if (!item) throw notFound(`There is no ${id}. Run 'tea-pet content list' to see what there is.`);
  return item;
}

/** Runs the build's own checker on everything, as the app does after a save. */
export async function check(ctx: CommandContext): Promise<CheckSummary> {
  await useEngine(ctx);
  const { validateContent } = await import("../electron/features/engine/validate");
  return summarise(await validateContent());
}

/** How often a change is made again when another program saved the same item between its read and its write. */
const TRIES = 25;

/**
 * Reads the document, edits it and writes it against the revision that was read. The store takes its lock for
 * the read and for the write separately, so another process can save in between: then both are done again on
 * what is there now. `edit` may so run more than once.
 */
async function rewrite(ctx: CommandContext, id: ContentId, edit: (text: string) => string, images: readonly ImageWrite[]): Promise<boolean> {
  const content = await store(ctx);
  await findItem(ctx, id);
  const { STALE_MESSAGE, writeContent } = await import("../electron/features/engine/contentEdit");
  for (let attempt = 1; ; attempt++) {
    const doc = await content.read(id);
    let next: string;
    try {
      next = edit(doc.text);
    } catch (e) {
      if (e instanceof YamlEditError) throw failed(`That change could not be made: ${e.message}`);
      throw e;
    }
    if (next === doc.text && images.length === 0) return false;
    try {
      await writeContent(content, id, next, doc.revision, images);
      return true;
    } catch (e) {
      if (!(e instanceof Error) || e.message !== STALE_MESSAGE) throw e;
      if (attempt >= TRIES) throw busy(`${id} kept being changed by something else, so nothing was saved. Try again.`);
      await sleep(Math.random() * Math.min(20 * attempt, 200), undefined, { signal: ctx.signal });
    }
  }
}

/**
 * One change to an item's document. `edit` gets the file's text and returns the new text (the functions in
 * shared/edits). The change is written even when the check then finds problems, as in the app: the problems
 * are in the result for the person or assistant to fix.
 */
export async function editDoc(ctx: CommandContext, id: ContentId, edit: (text: string) => string, images: readonly ImageWrite[] = []): Promise<EditResult> {
  const changed = await rewrite(ctx, id, edit, images);
  const skip = ctx.flags.boolean(NO_CHECK_FLAG.name);
  return { item: id, changed, check: changed && !skip ? await check(ctx) : null };
}

/** A PNG from the person's disk as the app's "choose a picture" gives it: checked, with a safe file name. */
export async function readPng(ctx: CommandContext, path: string, as?: string): Promise<ImageWrite & { width: number; height: number }> {
  const { MAX_IMAGE_BYTES, checkPng, pngFileName } = await import("../electron/features/engine/contentRules");
  const file = ctx.resolvePath(path);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw notFound(`There is no file at ${file}.`);
  if (info.size > MAX_IMAGE_BYTES) throw failed("That picture is too large.");
  const data = new Uint8Array(await readFile(file));
  const name = pngFileName(as ?? basename(file));
  return { name, data, ...checkPng(basename(file), data) };
}

/** The human form of an edit's result, for a command's `text`. */
export function editText(done: string, r: EditResult): string {
  if (!r.changed) return "Nothing changed.";
  const lines = [done];
  if (r.check && !r.check.ran) lines.push("Not checked: the checking tools are not installed (tea-pet tools install basic).");
  for (const p of r.check?.problems ?? []) lines.push(`Problem in ${p.file} at ${p.where || "the top"}: ${p.message}`);
  for (const w of r.check?.warnings ?? []) lines.push(`Warning: ${w}`);
  return lines.join("\n");
}
