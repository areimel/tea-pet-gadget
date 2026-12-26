// Packs: your content in one zip file, to keep or to share. The same export and import as the app's.
import { access, readFile, stat } from "node:fs/promises";
import { PACK_LIMITS, readPack } from "../../electron/features/engine/packZip";
import { exportPack, importPack } from "../../electron/features/engine/packStore";
import { writeFileAtomic } from "../../electron/features/engine/sourceFs";
import { SAVE_NOTICE } from "../../shared/edits/notice";
import type { ContentId } from "../../shared/ipc/content";
import { type Command, type CommandContext, defineCommand } from "../command";
import { type CheckSummary, NO_CHECK_FLAG, check, editText, store } from "../doc";
import { cancelled, failed, notFound } from "../errors";

const packExport = defineCommand({
  name: "pack export",
  summary: "Save your own teas, pets, themes and title cards to one zip file.",
  details: "Only what you changed or added goes in, with the art's credits. Replacing a file that is already there needs --yes.",
  args: [{ name: "file", description: "Where to save the pack (.zip is added if missing)", required: true }],
  examples: ["tea-pet pack export my-teas.zip"],
  changes: "files",
  overwrites: true,
  run: async (ctx) => {
    const typed = ctx.args.required("file");
    const file = ctx.resolvePath(/\.zip$/i.test(typed) ? typed : `${typed}.zip`);
    const content = await store(ctx);
    const items = (await content.list()).filter((i) => i.origin !== "stock").map((i) => i.id);
    if (!ctx.json) ctx.stderr(`${SAVE_NOTICE.body}\n`);
    const exists = await access(file).then(() => true, () => false);
    if (exists && !(await ctx.confirm(`Replace the file ${file}?`))) throw cancelled();
    const data = await exportPack(content);
    await writeFileAtomic(file, data);
    return { file, items, bytes: data.byteLength, notice: SAVE_NOTICE.body };
  },
  text: ({ file, items }) => (items.length === 0
    ? `Saved ${file}. You have not changed or added anything, so it holds nothing of your own.`
    : `Saved ${items.join(", ")} to ${file}.`),
});

async function openPack(ctx: CommandContext, typed: string) {
  const file = ctx.resolvePath(typed);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw notFound(`There is no file at ${file}.`);
  if (info.size > PACK_LIMITS.zipBytes) throw failed("That pack is too large.");
  return { file, pack: readPack(new Uint8Array(await readFile(file))) };
}

interface Imported {
  file: string;
  dryRun: boolean;
  items: ContentId[];
  /** The items you already have your own version of, which the import replaces. */
  replaces: ContentId[];
  activePet: string | null;
  activeTheme: string | null;
  check: CheckSummary | null;
}

const packImport = defineCommand({
  name: "pack import",
  summary: "Bring in the teas, pets, themes and title cards from a pack.",
  details: "An item you already changed or added is replaced only after you agree (--yes). "
    + "--dry-run shows what the pack holds and changes nothing.",
  args: [{ name: "file", description: "The pack's zip file", required: true }],
  flags: [{ name: "dry-run", type: "boolean", description: "Only report what would be imported and replaced" }, NO_CHECK_FLAG],
  examples: ["tea-pet pack import my-teas.zip --dry-run", "tea-pet pack import my-teas.zip --yes"],
  changes: "content",
  destructive: true,
  run: async (ctx): Promise<Imported> => {
    const { file, pack } = await openPack(ctx, ctx.args.required("file"));
    const content = await store(ctx);
    const own = (await content.list()).filter((i) => i.origin !== "stock" && pack.items.has(i.id));
    const found = {
      file, replaces: own.map((i) => i.id), activePet: pack.state.activePet, activeTheme: pack.state.activeTheme,
    };
    if (ctx.flags.boolean("dry-run")) return { ...found, dryRun: true, items: [...pack.items.keys()], check: null };
    const items = await importPack(content, pack,
      (names) => ctx.confirm(`This replaces your own versions of: ${names.join(", ")}. It cannot be undone.`));
    if (!items) throw cancelled();
    return { ...found, dryRun: false, items, check: ctx.flags.boolean(NO_CHECK_FLAG.name) ? null : await check(ctx) };
  },
  text: (data) => {
    if (data.dryRun) {
      return `The pack holds: ${data.items.join(", ")}.\n`
        + (data.replaces.length > 0 ? `Importing it would replace your own: ${data.replaces.join(", ")}.` : "Importing it would replace nothing of yours.")
        + "\nNothing was changed.";
    }
    return editText(`Imported ${data.items.join(", ")}.`, { item: data.items[0], changed: true, check: data.check });
  },
});

export const commands: readonly Command[] = [packExport, packImport];
