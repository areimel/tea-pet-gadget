// The pictures of an item, by file path.
import { access } from "node:fs/promises";
import { pngSize } from "../../../electron/features/engine/contentRules";
import { writeFileAtomic } from "../../../electron/features/engine/sourceFs";
import { valueIn, parsedValue } from "../../../shared/edits/values";
import { type KeyPath, formatKeyPath } from "../../../shared/yaml";
import { defineCommand } from "../../command";
import { NO_CHECK_FLAG, editDoc, editText, readPng, store } from "../../doc";
import { cancelled, usageError } from "../../errors";
import { table } from "../../output";
import { findContent, noSuch, pngPath, sentence } from "../editing";
import { ITEM_ARG, itemOf } from "./shared";

const NAME_ARG = { name: "name", description: "The picture's file name, such as sprites.png", required: true } as const;

export const imageList = defineCommand({
  name: "content image list",
  summary: "List an item's pictures and their sizes.",
  args: [ITEM_ARG],
  examples: ["tea-pet content image list pet:sprout"],
  changes: "nothing",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const item = await findContent(ctx, id);
    const content = await store(ctx);
    const images = [];
    for (const name of item.images) {
      const data = await content.readImage(id, name);
      images.push({ name, width: pngSize(data)?.width ?? null, height: pngSize(data)?.height ?? null, bytes: data.byteLength });
    }
    return { item: id, images };
  },
  text: ({ item, images }) => (images.length === 0 ? `${item} has no pictures.`
    : table([["Name", "Size", "Bytes"], ...images.map((i) => [i.name, `${i.width}x${i.height}`, String(i.bytes)])]).join("\n")),
});

export const imageGet = defineCommand({
  name: "content image get",
  summary: "Save one of an item's pictures to a file.",
  details: "The name given to --out ends in .png (added when left off). Replacing a file that is already there needs --yes.",
  args: [ITEM_ARG, NAME_ARG],
  flags: [{ name: "out", type: "string", description: "Where to save the picture", required: true }],
  examples: [
    "tea-pet content image get pet:sprout sprites.png --out sprites.png",
    "tea-pet content image get pet:sprout background.png --out background.png",
    "tea-pet content image get theme:sprout button.png --out button.png",
  ],
  changes: "files",
  overwrites: true,
  run: async (ctx) => {
    const id = itemOf(ctx);
    const name = ctx.args.required("name");
    const item = await findContent(ctx, id);
    if (!item.images.includes(name)) throw noSuch("picture", name, item.images);
    const data = await (await store(ctx)).readImage(id, name);
    const file = await pngPath(ctx, ctx.flags.required("out"));
    const exists = await access(file).then(() => true, () => false);
    if (exists && !(await ctx.confirm(`Replace the file ${file}?`))) throw cancelled();
    await writeFileAtomic(file, data);
    return { item: id, name, file, bytes: data.byteLength };
  },
  text: (data) => `Saved ${data.name} to ${data.file}.`,
});

/** The key paths whose value is this file name. */
function mentions(value: unknown, name: string, at: KeyPath = []): string[] {
  if (value === name) return [formatKeyPath(at)];
  if (value === null || typeof value !== "object") return [];
  const keys: KeyPath = Array.isArray(value) ? value.map((_, i) => i) : Object.keys(value);
  return keys.flatMap((k) => mentions(valueIn(value, [k]), name, [...at, k]));
}

export const imageSet = defineCommand({
  name: "content image set",
  summary: "Add or replace a picture of a pet or theme.",
  details: "Only the picture is written, into your own copy, without asking, like Save in the app; content reset "
    + "goes back. The item's file is not changed: a new name is used only once a key in the file names it "
    + "(content set). Without --as the picture keeps its own file name, made safe.",
  args: [ITEM_ARG, { name: "png", description: "The PNG picture to copy in", required: true }],
  flags: [{ name: "as", type: "string", description: "The file name to give it inside the item" }, NO_CHECK_FLAG],
  examples: [
    "tea-pet content image set pet:my_pet sprites.png",
    "tea-pet content image set theme:my_theme button.png",
  ],
  changes: "content",
  run: async (ctx) => {
    const id = itemOf(ctx);
    if (!/^(pet|theme):/.test(id)) throw usageError("Pictures can only be changed in pets and themes.");
    const { name, data, width, height } = await sentence(() => readPng(ctx, ctx.args.required("png"), ctx.flags.string("as")));
    const replaced = (await findContent(ctx, id)).images.includes(name);
    const result = await editDoc(ctx, id, (text) => text, [{ name, data }]);
    const { text } = await (await store(ctx)).read(id);
    let referencedBy: string[] = [];
    try {
      referencedBy = mentions(parsedValue(text), name);
    } catch {
      // A file with a mistake names nothing that can be read; the check reports the mistake.
    }
    const note = referencedBy.length > 0
      ? `The item's file was not changed. It already uses ${name} at ${referencedBy.join(", ")}.`
      : `The item's file was not changed and no key in it names ${name}, so it is not used yet. Set the key that should use it with content set.`;
    return { ...result, image: { name, width, height }, replaced, referencedBy, note };
  },
  text: (data) => `${editText(`${data.replaced ? "Replaced" : "Added"} ${data.image.name} in ${data.item}.`, data)}\n${data.note}`,
});
