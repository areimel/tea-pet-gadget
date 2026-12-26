// The Animations tab: add, rename, delete, speed, repeat and frames.
import { addAnimation, deleteAnimation, renameAnimation } from "../../../shared/edits/petsEdits";
import { switchValue, writeValue } from "../../../shared/edits/values";
import { type ArgSpec, type Command, type CommandContext, defineCommand, type FlagSpec } from "../../command";
import { confirmed } from "../../context";
import { editDoc, editText, NO_CHECK_FLAG } from "../../doc";
import { failed, usageError } from "../../errors";
import { numberList, openItem, pick } from "../editing";
import { animationNames, PET } from "./common";
import { animationList } from "./lists";

const ANIMATION: ArgSpec = { name: "animation", description: "The animation's name", required: true };
const FIELDS: readonly FlagSpec[] = [
  { name: "fps", type: "number", description: "Frames per second" },
  { name: "loop", type: "string", choices: ["true", "false"], description: "Repeat (true) or play once (false)" },
  { name: "frames", type: "string", description: "All its frames in playing order, such as 0,1,2,1" },
];

/** The fields given, written into one animation. An empty --frames takes every frame out. */
function writeFields(ctx: CommandContext, text: string, name: string): string {
  const at = ["animations", name];
  const fps = ctx.flags.number("fps");
  const loop = ctx.flags.string("loop");
  const frames = ctx.flags.string("frames");
  let out = text;
  if (fps !== undefined) out = writeValue(out, [...at, "fps"], fps);
  if (loop !== undefined) out = writeValue(out, [...at, "loop"], switchValue(loop === "true", true), true);
  if (frames !== undefined) out = writeValue(out, [...at, "frames"], frames.trim() === "" ? [] : numberList(frames, "--frames"));
  return out;
}

function newName(typed: string, taken: readonly string[]): string {
  const name = typed.trim();
  if (!name) throw usageError("The animation needs a name.");
  if (taken.includes(name)) throw failed(`There is already an animation called ${name}.`);
  return name;
}

const list = defineCommand({
  name: "pet animation list",
  summary: "List a pet's animations.",
  args: [PET],
  examples: ["tea-pet pet animation list sprout"],
  changes: "nothing",
  run: async (ctx) => animationList((await openItem(ctx, "pet")).value),
});

const add = defineCommand({
  name: "pet animation add",
  summary: "Add an animation to a pet.",
  args: [PET, ANIMATION],
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet pet animation add my_pet wave --frames 20,21,22 --fps 6 --loop true"],
  changes: "content",
  run: async (ctx) => {
    const { id, slug: pet, value } = await openItem(ctx, "pet");
    const name = newName(ctx.args.required("animation"), animationNames(value));
    const result = await editDoc(ctx, id, (text) => writeFields(ctx, addAnimation(text, name), name));
    return { ...result, pet, animation: name };
  },
  text: (data) => editText(`Added the animation ${data.animation}.`, data),
});

const set = defineCommand({
  name: "pet animation set",
  summary: "Change an animation's speed, repeat or frames.",
  details: "--frames gives the whole list, so it also adds, removes and reorders frames. Frames count from 0 on the sheet.",
  args: [PET, ANIMATION],
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet pet animation set my_pet idle --fps 3", "tea-pet pet animation set my_pet idle --frames 5,6,5"],
  changes: "content",
  run: async (ctx) => {
    if (FIELDS.every((f) => ctx.flags.string(f.name) === undefined)) throw usageError("Say what to change: --fps, --loop or --frames.");
    const { id, slug: pet, value } = await openItem(ctx, "pet");
    const name = pick(ctx.args.required("animation"), animationNames(value), "animation");
    const result = await editDoc(ctx, id, (text) => writeFields(ctx, text, name));
    return { ...result, pet, animation: name };
  },
  text: (data) => editText(`Saved the animation ${data.animation}.`, data),
});

const rename = defineCommand({
  name: "pet animation rename",
  summary: "Rename an animation; reactions that use it follow.",
  args: [PET, ANIMATION, { name: "new-name", description: "Its new name", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet pet animation rename my_pet cheer party"],
  changes: "content",
  run: async (ctx) => {
    const { id, slug: pet, value } = await openItem(ctx, "pet");
    const names = animationNames(value);
    const from = pick(ctx.args.required("animation"), names, "animation");
    const to = newName(ctx.args.required("new-name"), names.filter((n) => n !== from));
    const result = await editDoc(ctx, id, (text) => renameAnimation(text, from, to));
    return { ...result, pet, animation: to };
  },
  text: (data) => editText(`The animation is now called ${data.animation}.`, data),
});

const remove = defineCommand({
  name: "pet animation remove",
  summary: "Delete an animation; reactions that use it go back to the same as waiting.",
  args: [PET, ANIMATION],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet pet animation remove my_pet wave --yes"],
  changes: "content",
  destructive: true,
  run: async (ctx) => {
    const { id, slug: pet, value } = await openItem(ctx, "pet");
    const name = pick(ctx.args.required("animation"), animationNames(value), "animation");
    const removed = animationList(value).find((a) => a.name === name) ?? null;
    await confirmed(ctx, `Delete the animation ${name}?`);
    const result = await editDoc(ctx, id, (text) => deleteAnimation(text, name));
    return { ...result, pet, removed };
  },
  text: (data) => editText(`Deleted the animation ${data.removed?.name}.`, data),
});

export const animationCommands: readonly Command[] = [list, add, set, rename, remove];
