// Colours, text styles, screen backgrounds and the button labels and notice every screen shares.
import { backgroundOptions, colourNames, styleNames } from "../../../shared/edits/themes";
import { typedNumber, valueIn, writeValue } from "../../../shared/edits/values";
import { type Command, defineCommand } from "../../command";
import { editDoc, editText, NO_CHECK_FLAG } from "../../doc";
import { usageError } from "../../errors";
import { pick } from "../editing";
import { openTheme, SCREEN, screenOf, THEME } from "./common";

const colourSet = defineCommand({
  name: "theme colour set",
  summary: "Change a colour everywhere the theme uses it.",
  args: [THEME, { name: "name", description: "The colour's name, such as ink", required: true },
    { name: "value", description: "The colour as #rrggbb (quote it in a terminal)", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet theme colour set my_theme ink \"#203040\""],
  changes: "content",
  run: async (ctx) => {
    const { id, value } = await openTheme(ctx);
    const name = pick(ctx.args.required("name"), colourNames(value), "colour");
    return editDoc(ctx, id, (text) => writeValue(text, ["colors", name], ctx.args.required("value")));
  },
  text: (data) => editText("Saved the colour.", data),
});

/** "" or "none" leaves the key out, as the app's empty choice does. */
const emptied = (typed: string): string => (typed === "none" ? "" : typed);

const styleSet = defineCommand({
  name: "theme style set",
  summary: "Change a text style's colour, outline or size.",
  details: "--outline none and --scale none take the outline or the size out of the style.",
  args: [THEME, { name: "style", description: "The text style's name, such as title", required: true }],
  flags: [
    { name: "colour", type: "string", description: "One of the theme's colour names" },
    { name: "outline", type: "string", description: "One of the theme's colour names, or none" },
    { name: "scale", type: "string", description: "Size in times, or none for the normal size" },
    NO_CHECK_FLAG,
  ],
  examples: ["tea-pet theme style set my_theme title --colour sky --scale 3"],
  changes: "content",
  run: async (ctx) => {
    const [colour, outline, scale] = ["colour", "outline", "scale"].map((f) => ctx.flags.string(f));
    if ([colour, outline, scale].every((v) => v === undefined)) throw usageError("Say what to change: --colour, --outline or --scale.");
    const { id, value } = await openTheme(ctx);
    const colours = colourNames(value);
    const at = ["styles", pick(ctx.args.required("style"), styleNames(value), "text style")];
    return editDoc(ctx, id, (text) => {
      let out = text;
      if (colour !== undefined) out = writeValue(out, [...at, "color"], pick(colour, colours, "colour"));
      if (outline !== undefined) {
        const next = colours.includes(outline) ? outline : emptied(outline);
        out = writeValue(out, [...at, "outline"], next && pick(next, colours, "colour"), true);
      }
      if (scale !== undefined) out = writeValue(out, [...at, "scale"], typedNumber(emptied(scale)), true);
      return out;
    });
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
    const { id, value } = await openTheme(ctx);
    const screen = screenOf(value, ctx.args.required("screen"));
    const background = pick(ctx.flags.string("background") ?? "", backgroundOptions(value).map((o) => o.value), "background");
    return editDoc(ctx, id, (text) => writeValue(text, ["screens", screen, "background"], background));
  },
  text: (data) => editText("Saved the background.", data),
});

/** What the theme editor's "Buttons and notice" panel changes. */
const LAYOUT: Readonly<Record<string, readonly (string | number)[]>> = {
  "buttons.radius": ["layout", "buttons", "radius"],
  "buttons.a.angle": ["layout", "buttons", "a", "angle"],
  "buttons.b.angle": ["layout", "buttons", "b", "angle"],
  "notice.at.0": ["layout", "notice", "at", 0],
  "notice.at.1": ["layout", "notice", "at", 1],
  "notice.line_height": ["layout", "notice", "line_height"],
};

const layoutValues = (value: unknown) =>
  Object.entries(LAYOUT).map(([key, path]) => ({ key, value: valueIn(value, [...path]) ?? null }));

const layoutShow = defineCommand({
  name: "theme layout show",
  summary: "Show where the button labels and the notice sit on every screen.",
  details: "buttons.radius is the distance from the centre; angles are degrees clockwise from 12 o'clock; "
    + "notice.at.0 and notice.at.1 are the centre across and the first line down.",
  args: [THEME],
  examples: ["tea-pet theme layout show sprout"],
  changes: "nothing",
  run: async (ctx) => layoutValues((await openTheme(ctx)).value),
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
    const key = pick(typed, Object.keys(LAYOUT), "layout key");
    const { id } = await openTheme(ctx);
    return editDoc(ctx, id, (text) => writeValue(text, [...LAYOUT[key]], ctx.args.number("value")));
  },
  text: (data) => editText("Saved the layout.", data),
});

export const lookCommands: readonly Command[] = [colourSet, styleSet, screenSet, layoutShow, layoutSet];
