// Pictures of the device's screens, so that a change to a theme or pet can be seen without the device.
import { access, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { ContentId } from "../../shared/ipc/content";
import { defineCommand, type Command, type CommandContext, type FlagSpec } from "../command";
import { cancelled, failed, usageError } from "../errors";
import { itemRow, outputPath, pngPath, slugOfId } from "./editing";

const THEME_FLAG: FlagSpec = { name: "theme", type: "string", description: "The theme to draw with (default: the one in use)" };
const PET_FLAG: FlagSpec = { name: "pet", type: "string", description: "The pet to draw with (default: the one in use)" };
const SCALE_FLAG: FlagSpec = {
  name: "scale", type: "number", default: 2, choices: ["1", "2", "3", "4"],
  description: "Picture pixels per screen pixel; 2 is the device's own size",
};
const ROUND_FLAG: FlagSpec = { name: "round", type: "boolean", description: "Cut to the round screen, clear outside" };

/** The engine and the drawing code, loaded only when a preview command runs. */
async function load() {
  const [content, draw, { readContract }, { sourceDir }, { screenIds, screenName, showsPet }, { SHORT_HINTS }] = await Promise.all([
    import("../preview/content"),
    import("../preview/draw"),
    import("../../electron/features/engine/source"),
    import("../../electron/features/engine/workspace"),
    import("../../shared/edits/themes"),
    import("../../shared/preview/hintsModel"),
  ]);
  return { ...content, ...draw, contract: () => readContract(sourceDir()), screenIds, screenName, showsPet, SHORT_HINTS };
}

const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);

/** Writes the pictures, after one question when some of the files are already there. */
async function save(ctx: CommandContext, files: readonly { file: string; data: Uint8Array }[]): Promise<void> {
  const taken: string[] = [];
  for (const { file } of files) if (await exists(file)) taken.push(file);
  if (taken.length > 0) {
    const what = taken.length === 1 ? `the file ${taken[0]}` : `${taken.length} files in ${dirname(taken[0] as string)}`;
    if (!(await ctx.confirm(`Replace ${what}?`))) throw cancelled();
  }
  const { writeFileAtomic } = await import("../../electron/features/engine/sourceFs");
  for (const { file, data } of files) {
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFileAtomic(file, data);
    } catch (e) {
      throw failed(`The picture could not be saved to ${file}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

/** "name=text,other=text"; a comma that is not followed by "name=" is part of the text. */
function slotValues(text: string | undefined, known: readonly string[]): Record<string, string> {
  if (text === undefined) return {};
  return Object.fromEntries(text.split(/,(?=\s*[a-z0-9_]+=)/).map((pair) => {
    const at = pair.indexOf("=");
    if (at < 0) throw usageError(`--values takes name=text pairs, such as time_left=0:05. '${pair}' is not in that form.`);
    const name = pair.slice(0, at).trim();
    if (!known.includes(name)) throw usageError(`There is no value '${name}'. The values are: ${known.join(", ")}.`);
    return [name, pair.slice(at + 1)];
  }));
}

function moment(ctx: CommandContext, name: "frame" | "time-ms"): number | undefined {
  const n = ctx.flags.number(name);
  if (n !== undefined && (!Number.isInteger(n) || n < 0)) throw usageError(`--${name} must be a whole number, 0 or more.`);
  return n;
}

const list = defineCommand({
  name: "preview list",
  summary: "List the screens that can be drawn, and the pet states, themes and pets to draw them with.",
  flags: [THEME_FLAG],
  examples: ["tea-pet preview list", "tea-pet preview list --json"],
  changes: "nothing",
  run: async (ctx) => {
    const p = await load();
    const theme = await p.readTheme(ctx);
    const contract = await p.contract();
    const { items } = await p.chooseItem(ctx, "theme");
    const named = (kind: "pet" | "theme") => items.filter((i) => i.id.startsWith(`${kind}:`)).map((i) => {
      const { item, name, inUse } = itemRow(i);
      return { item, [kind]: slugOfId(i.id), name, inUse };
    });
    return {
      theme: theme.slug,
      screens: p.screenIds(theme.value).map((screen) => ({ screen, name: p.screenName(screen), showsPet: p.showsPet(theme.value, screen) })),
      petStates: contract.petStates,
      petMotions: contract.petMotions,
      values: contract.slots,
      themes: named("theme"),
      pets: named("pet"),
    };
  },
  text: (data) => {
    const names = (all: { item: string; inUse: boolean }[]) =>
      all.map((i) => `${slugOfId(i.item as ContentId)}${i.inUse ? " (in use)" : ""}`).join(", ");
    const wide = Math.max(...data.screens.map((s) => s.screen.length), 0);
    return [
      `Screens of the theme ${data.theme} (* shows the pet):`,
      ...data.screens.map((s) => `  ${s.screen.padEnd(wide)}  ${s.showsPet ? "*" : " "} ${s.name}`),
      `Pet states: ${data.petStates.join(", ")}`,
      `Pet motions: ${data.petMotions.join(", ")}`,
      `Themes: ${names(data.themes)}`,
      `Pets: ${names(data.pets)}`,
    ].join("\n");
  },
});

const one = defineCommand({
  name: "preview",
  summary: "Draw one screen of the device to a PNG picture.",
  details: "Draws your theme and pet as they are now, with sample words and values. 'preview list' shows the screens. "
    + "The same command line always gives the same picture: the animation is at its start unless --frame or --time-ms say otherwise. "
    + "The name given to --out ends in .png (added when left off).",
  args: [{ name: "screen", description: "The screen's id, such as menu (preview list shows them)", required: true }],
  flags: [
    { name: "out", type: "string", description: "Where to save the picture", required: true },
    THEME_FLAG, PET_FLAG,
    { name: "state", type: "string", description: "The pet's state, such as brewing", default: "idle" },
    { name: "frame", type: "number", description: "Which step of the pet's animation, from 0" },
    { name: "time-ms", type: "number", description: "How long after the animation began, in milliseconds" },
    SCALE_FLAG, ROUND_FLAG,
    { name: "values", type: "string", description: "Text to show in place of the samples: time_left=0:05,tea_name=Sencha" },
  ],
  examples: [
    "tea-pet preview menu --out menu.png",
    "tea-pet preview steeping --state brewing --frame 2 --values time_left=0:05 --round --out steeping.png",
  ],
  changes: "files",
  overwrites: true,
  run: async (ctx) => {
    const screen = ctx.args.required("screen");
    const out = await pngPath(ctx, ctx.flags.required("out"));
    const frame = moment(ctx, "frame");
    const timeMs = moment(ctx, "time-ms");
    if (frame !== undefined && timeMs !== undefined) throw usageError("Give --frame or --time-ms, not both.");

    const p = await load();
    const theme = await p.readTheme(ctx);
    const screens = p.screenIds(theme.value);
    if (!screens.includes(screen)) throw usageError(`There is no screen '${screen}'. The screens are: ${screens.join(", ")}.`);
    const contract = await p.contract();
    const state = ctx.flags.required("state");
    if (!contract.petStates.includes(state)) throw usageError(`There is no pet state '${state}'. The states are: ${contract.petStates.join(", ")}.`);
    const values = slotValues(ctx.flags.string("values"), contract.slots);

    const scene = await p.readScene(ctx, theme);
    const paint = await p.screenPainter(scene);
    const picture = await paint({
      screen, state, frame, timeMs, scale: ctx.flags.number("scale") as number,
      slots: { ...contract.slotExamples, ...values }, hints: p.SHORT_HINTS,
      circle: ctx.flags.boolean("round") ? contract.circle : undefined,
    });
    await save(ctx, [{ file: out, data: picture.data }]);
    return { file: out, width: picture.side, height: picture.side, screen, theme: theme.slug, pet: scene.pet.slug, state };
  },
  text: (data) => `Saved ${data.screen} to ${data.file} (${data.width} by ${data.height}).`,
});

const all = defineCommand({
  name: "preview all",
  summary: "Draw every screen of a theme to PNG pictures in a folder.",
  details: "Each file is named after its screen, such as menu.png. The pet is waiting and the values are samples.",
  flags: [
    { name: "out", type: "string", description: "The folder for the pictures; it is made if missing", required: true },
    THEME_FLAG, PET_FLAG, SCALE_FLAG, ROUND_FLAG,
  ],
  examples: ["tea-pet preview all --out screens", "tea-pet preview all --theme my_theme --out screens --yes"],
  changes: "files",
  overwrites: true,
  run: async (ctx) => {
    const folder = await outputPath(ctx, ctx.flags.required("out"), "folder", "--out");
    const p = await load();
    const theme = await p.readTheme(ctx);
    const contract = await p.contract();
    const scene = await p.readScene(ctx, theme);
    const paint = await p.screenPainter(scene);
    const files: { screen: string; file: string; data: Uint8Array }[] = [];
    let side = 0;
    for (const screen of p.screenIds(theme.value)) {
      // Screen ids come from the theme's file: one that is not a plain name must not leave the folder.
      if (!/^[A-Za-z0-9_-]+$/.test(screen)) throw failed(`The screen '${screen}' cannot be used as a file name.`);
      const picture = await paint({
        screen, state: "idle", scale: ctx.flags.number("scale") as number, slots: contract.slotExamples, hints: p.SHORT_HINTS,
        circle: ctx.flags.boolean("round") ? contract.circle : undefined,
      });
      side = picture.side;
      files.push({ screen, file: join(folder, `${screen}.png`), data: picture.data });
    }
    await save(ctx, files);
    return {
      folder, width: side, height: side, theme: theme.slug, pet: scene.pet.slug,
      files: files.map(({ screen, file }) => ({ screen, file })),
    };
  },
  text: (data) => [`Saved ${data.files.length} pictures to ${data.folder}:`, ...data.files.map((f) => `  ${f.file}`)].join("\n"),
});

export const commands: readonly Command[] = [list, one, all];
