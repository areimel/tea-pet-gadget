// Colours, text styles, screen backgrounds and the button labels and notice every screen shares.
import { backgroundOptions, colourNames, LAYOUT_GROUPS, styleNames } from "../../../shared/edits/themes";
import { valueIn, writeValue } from "../../../shared/edits/values";
import { type Command, defineCommand } from "../../command";
import { editDoc, editText, NO_CHECK_FLAG } from "../../doc";
import { usageError } from "../../errors";
import { openItem, pick } from "../editing";
import { SCREEN, screenOf, THEME } from "./common";

const colourSet = defineCommand({
  name: "theme colour set",
  aliases: ["theme color set"],
  summary: "Change a colour everywhere the theme uses it.",
  args: [THEME, { name: "name", description: "The colour's name, such as ink", required: true },
    { name: "value", description: "The colour as #rrggbb (quote it in a terminal)", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet theme colour set my_theme ink \"#203040\""],
  changes: "content",
  run: async (ctx) => {
    const colour = ctx.args.required("value");
    if (!colour.trim()) throw usageError("The colour needs a value.");
    const { id, slug: theme, value } = await openItem(ctx, "theme");
    const name = pick(ctx.args.required("name"), colourNames(value), "colour");
    return { ...await editDoc(ctx, id, (text) => writeValue(text, ["colors", name], colour)), theme };
  },
  text: (data) => editText("Saved the colour.", data),
});

/** "" or "none" leaves the key out, as the app's empty choice does. */
const emptied = (typed: string): string => (typed === "none" ? "" : typed);

const styleSet = defineCommand({
  name: "theme style set",
  summary: "Change a text style's colour, outline or size.",
  details: "--outline none takes the outline out of the style; --no-scale takes its size out, for the normal size.",
  args: [THEME, { name: "style", description: "The text style's name, such as title", required: true }],
  flags: [
    { name: "colour", aliases: ["color"], type: "string", description: "One of the theme's colour names" },
    { name: "outline", type: "string", description: "One of the theme's colour names, or none" },
    { name: "scale", type: "number", description: "Size in times" },
    { name: "no-scale", type: "boolean", description: "Back to the normal size" },
    NO_CHECK_FLAG,
  ],
  examples: ["tea-pet theme style set my_theme title --colour sky --scale 3"],
  changes: "content",
  run: async (ctx) => {
    const [colour, outline] = ["colour", "outline"].map((f) => ctx.flags.string(f));
    const scale = ctx.flags.number("scale");
    const plain = ctx.flags.boolean("no-scale");
    if ([colour, outline, scale].every((v) => v === undefined) && !plain) {
      throw usageError("Say what to change: --colour, --outline, --scale or --no-scale.");
    }
    if (scale !== undefined && plain) throw usageError("Give --scale or --no-scale, not both.");
    const { id, slug: theme, value } = await openItem(ctx, "theme");
    const colours = colourNames(value);
    const at = ["styles", pick(ctx.args.required("style"), styleNames(value), "text style")];
    const result = await editDoc(ctx, id, (text) => {
      let out = text;
      if (colour !== undefined) out = writeValue(out, [...at, "color"], pick(colour, colours, "colour"));
      if (outline !== undefined) {
        const next = colours.includes(outline) ? outline : emptied(outline);
        out = writeValue(out, [...at, "outline"], next && pick(next, colours, "colour"), true);
      }
      if (scale !== undefined || plain) out = writeValue(out, [...at, "scale"], scale ?? "", true);
      return out;
    });
    return { ...result, theme };
  },
  text: (data) => editText("Saved the text style.", data),
});

const screenSet = defineCommand({
  name: "theme screen set",
  summary: "Change a screen's background.",
  args: [THEME, SCREEN],
  flags: [{ name: "background", type: "string", required: true, description: "pet (the pet's picture) or a colour name" }, NO_CHECK_FLAG],
  examples: ["tea-pet theme screen set my_theme menu --background cream"],
  changes: "content",
  run: async (ctx) => {
    const { id, slug: theme, value } = await openItem(ctx, "theme");
    const screen = screenOf(value, ctx.args.required("screen"));
    const background = pick(ctx.flags.string("background") ?? "", backgroundOptions(value).map((o) => o.value), "background");
    return { ...await editDoc(ctx, id, (text) => writeValue(text, ["screens", screen, "background"], background)), theme };
  },
  text: (data) => editText("Saved the background.", data),
});

/** What the theme editor's "Buttons and notice" panel changes, keyed as the path below `layout`. */
const LAYOUT = new Map(LAYOUT_GROUPS.flatMap((group) => group.fields.map((field) => {
  const path = [...group.path, ...field.path];
  return [path.slice(1).join("."), { path, meaning: `${group.title}, ${field.label.toLowerCase()}` }] as const;
})));
const LAYOUT_KEYS = [...LAYOUT].map(([key, { meaning }]) => `${key}: ${meaning}`).join("; ");

const layoutValues = (value: unknown) =>
  [...LAYOUT].map(([key, { path }]) => ({ key, value: valueIn(value, path) ?? null }));

const layoutShow = defineCommand({
  name: "theme layout show",
  summary: "Show where the button labels and the notice sit on every screen.",
  details: `The keys: ${LAYOUT_KEYS}. Angles are degrees clockwise from 12 o'clock.`,
  args: [THEME],
  examples: ["tea-pet theme layout show sprout"],
  changes: "nothing",
  run: async (ctx) => layoutValues((await openItem(ctx, "theme")).value),
});

const layoutSet = defineCommand({
  name: "theme layout set",
  summary: "Move the button labels or the notice.",
  args: [THEME, { name: "key", description: "One of the keys 'theme layout show' lists", required: true },
    { name: "value", description: "The new number", required: true, type: "number" }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet theme layout set my_theme buttons.a.angle -50"],
  changes: "content",
  run: async (ctx) => {
    const typed = ctx.args.required("key").replace(/^layout\./, "").replace(/\[(\d+)\]/g, ".$1");
    const key = pick(typed, [...LAYOUT.keys()], "layout key");
    const value = ctx.args.number("value");
    const { id, slug: theme } = await openItem(ctx, "theme");
    const { path } = LAYOUT.get(key) as { path: (string | number)[] };
    return { ...await editDoc(ctx, id, (text) => writeValue(text, path, value)), theme, key, value };
  },
  text: (data) => editText("Saved the layout.", data),
});

export const lookCommands: readonly Command[] = [colourSet, styleSet, screenSet, layoutShow, layoutSet];
