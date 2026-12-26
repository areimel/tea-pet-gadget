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
import { outputPath, sentence } from "./editing";

const packExport = defineCommand({
  name: "pack export",
  summary: "Save your own teas, pets, themes and title cards to one zip file.",
  details: "Only what you changed or added goes in, with the art's credits, so there must be something of your own. "
    + "Replacing a file that is already there needs --yes.",
  args: [{ name: "file", description: "Where to save the pack (.zip is added if missing)", required: true }],
  examples: ["tea-pet pack export my-teas.zip"],
  changes: "files",
  overwrites: true,
  run: async (ctx) => {
    const typed = ctx.args.required("file");
    await outputPath(ctx, typed, "file", "<file>");
    const file = await outputPath(ctx, /\.zip$/i.test(typed) ? typed : `${typed}.zip`, "file", "<file>");
    const content = await store(ctx);
    const items = (await content.list()).filter((i) => i.origin !== "stock").map((i) => i.id);
    if (items.length === 0) throw failed("You have not changed or added anything yet, so there is nothing to put in a pack.");
    if (!ctx.json) ctx.stderr(`${SAVE_NOTICE.body}\n`);
    const exists = await access(file).then(() => true, () => false);
    if (exists && !(await ctx.confirm(`Replace the file ${file}?`))) throw cancelled();
    const data = await exportPack(content);
    await writeFileAtomic(file, data);
    return { file, items, bytes: data.byteLength, notice: SAVE_NOTICE.body };
  },
  text: ({ file, items }) => `Saved ${items.join(", ")} to ${file}.`,
});

async function openPack(ctx: CommandContext, typed: string) {
  const file = ctx.resolvePath(typed);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw notFound(`There is no file at ${file}.`);
  if (info.size > PACK_LIMITS.zipBytes) throw failed("That pack is too large.");
  const data = new Uint8Array(await readFile(file));
  return { file, pack: await sentence(() => readPack(data)) };
}

interface Imported {
  file: string;
  dryRun: boolean;
  changed: boolean;
  items: ContentId[];
  /** The items you already have your own version of, which the import replaces. */
  replaces: ContentId[];
  /** The pet and theme the pack puts in use (folder names). */
  petInUse: string | null;
  themeInUse: string | null;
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
      file, replaces: own.map((i) => i.id), petInUse: pack.state.activePet, themeInUse: pack.state.activeTheme,
    };
    if (ctx.flags.boolean("dry-run")) return { ...found, dryRun: true, changed: false, items: [...pack.items.keys()], check: null };
    const items = await sentence(() => importPack(content, pack,
      (names) => ctx.confirm(`This replaces your own versions of: ${names.join(", ")}. It cannot be undone.`)));
    if (!items) throw cancelled();
    return { ...found, dryRun: false, changed: true, items, check: ctx.flags.boolean(NO_CHECK_FLAG.name) ? null : await check(ctx) };
  },
  text: (data) => {
    if (data.dryRun) {
      return `The pack holds: ${data.items.join(", ")}.\n`
        + (data.replaces.length > 0 ? `Importing it would replace your own: ${data.replaces.join(", ")}.` : "Importing it would replace nothing of yours.")
        + "\nNothing was changed.";
    }
    return editText(`Imported ${data.items.join(", ")}.`, { item: data.items[0], changed: data.changed, check: data.check });
  },
});

export const commands: readonly Command[] = [packExport, packImport];
