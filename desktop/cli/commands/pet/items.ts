// A pet as a whole: list, show, its name and sizes, and its two pictures.
import { readImages } from "../../../shared/edits/pets";
import { valueIn, writeValue } from "../../../shared/edits/values";
import type { ContentId } from "../../../shared/ipc/content";
import { type Command, type CommandContext, defineCommand, type FlagSpec } from "../../command";
import { editDoc, editText, NO_CHECK_FLAG, readPng, store } from "../../doc";
import { failed, usageError } from "../../errors";
import { itemRow, listItems, listText, resolveItem, sentence, slugOfItem } from "../editing";
import { openPet, PET } from "./common";
import { animationList, reactionList } from "./lists";

const list = defineCommand({
  name: "pet list",
  summary: "List the pets and which one is used on the device.",
  examples: ["tea-pet pet list"],
  changes: "nothing",
  run: (ctx) => listItems(ctx, "pet"),
  text: (rows) => listText("pet", rows),
});

/** A picture of the pet and its size in pixels, when it can be read. */
async function picture(ctx: CommandContext, id: ContentId, file: string) {
  const { pngSize } = await import("../../../electron/features/engine/contentRules");
  const content = await store(ctx);
  const bytes = file ? await content.readImage(id, file).catch(() => null) : null;
  const size = bytes && pngSize(bytes);
  return { name: file, width: size?.width ?? null, height: size?.height ?? null };
}

const show = defineCommand({
  name: "pet show",
  summary: "Show a pet's pictures, sizes, animations and reactions.",
  details: "Frames are numbered from 0, left to right and top to bottom on the sprite sheet, as they are in the file.",
  args: [PET],
  examples: ["tea-pet pet show sprout", "tea-pet pet show sprout --json"],
  changes: "nothing",
  run: async (ctx) => {
    const item = await resolveItem(ctx, "pet", ctx.args.required("pet"));
    const { value } = await openPet(ctx);
    const files = readImages(value);
    const sheet = await picture(ctx, item.id, files.sheet);
    const [frameWidth, frameHeight] = [0, 1].map((i) => valueIn(value, ["sprite", "frame", i]) ?? null);
    const cells = (size: number | null, frame: unknown) =>
      size !== null && typeof frame === "number" && frame > 0 ? Math.floor(size / frame) : null;
    return {
      ...itemRow(item),
      pet: slugOfItem(item),
      frameWidth,
      frameHeight,
      scale: valueIn(value, ["sprite", "scale"]) ?? null,
      sheet: { ...sheet, columns: cells(sheet.width, frameWidth), rows: cells(sheet.height, frameHeight) },
      background: await picture(ctx, item.id, files.background),
      animations: animationList(value),
      reactions: await reactionList(value),
    };
  },
});

const SETTINGS: readonly (FlagSpec & { path: (string | number)[] })[] = [
  { name: "name", type: "string", description: "The name shown for the pet", path: ["name"] },
  { name: "frame-width", type: "number", description: "Width of one frame on the sheet, in pixels", path: ["sprite", "frame", 0] },
  { name: "frame-height", type: "number", description: "Height of one frame on the sheet, in pixels", path: ["sprite", "frame", 1] },
  { name: "scale", type: "number", description: "Size on screen, in times the sheet's size", path: ["sprite", "scale"] },
];

const set = defineCommand({
  name: "pet set",
  summary: "Change a pet's name, frame size or size on screen.",
  args: [PET],
  flags: [...SETTINGS, NO_CHECK_FLAG],
  examples: ["tea-pet pet set sprout --scale 4", "tea-pet pet set my_pet --name Bud --frame-width 32 --frame-height 32"],
  changes: "content",
  run: async (ctx) => {
    const given = SETTINGS.filter((s) => ctx.flags.string(s.name) !== undefined);
    if (given.length === 0) throw usageError(`Say what to change: ${SETTINGS.map((s) => `--${s.name}`).join(", ")}.`);
    if (ctx.flags.string("name")?.trim() === "") throw usageError("The pet needs a name.");
    const { id, pet } = await openPet(ctx);
    const result = await editDoc(ctx, id, (text) => given.reduce(
      (out, s) => writeValue(out, s.path, s.type === "number" ? ctx.flags.number(s.name) : ctx.flags.string(s.name)), text));
    return { ...result, pet };
  },
  text: (data) => editText(`Saved ${data.item}.`, data),
});

/** `pet sheet` and `pet background`: the new picture takes the old one's file name, as in the app. */
function replacePicture(which: "sheet" | "background", summary: string, example: string): Command {
  return defineCommand({
    name: `pet ${which}`,
    summary,
    details: "The new picture goes into your own copy under the old one's file name, without asking, like Save in "
      + "the app. 'pet reset' goes back.",
    args: [PET, { name: "png", description: "The PNG picture to use", required: true }],
    flags: [NO_CHECK_FLAG],
    examples: [example],
    changes: "content",
    run: async (ctx) => {
      const { id, pet, value } = await openPet(ctx);
      const file = readImages(value)[which];
      const { isContentFileName } = await import("../../../shared/ipc/content");
      if (!isContentFileName(file) || !file.endsWith(".png")) throw failed(`The pet's file names no usable ${which} picture.`);
      const { data, width, height } = await sentence(() => readPng(ctx, ctx.args.required("png"), file));
      const result = await editDoc(ctx, id, (text) => text, [{ name: file, data }]);
      return { ...result, pet, image: { name: file, width, height } };
    },
    text: (data) => editText(`Replaced ${data.image.name} (${data.image.width} x ${data.image.height} pixels).`, data),
  });
}

export const itemsCommands: readonly Command[] = [
  list, show, set,
  replacePicture("sheet", "Replace a pet's sprite sheet.", "tea-pet pet sheet my_pet sprites.png"),
  replacePicture("background", "Replace the background behind a pet.", "tea-pet pet background my_pet background.png"),
];
