// The things on a screen: their words, style and place. Numbered from 1, as 'theme show --screen' lists them.
import { type FieldKey, fieldsFor } from "../../../shared/edits/elementFields";
import { atPath, elementPath, moveElement, nudgeElement } from "../../../shared/edits/elements";
import { asMap, elementsOf, pointOf, styleNames } from "../../../shared/edits/themes";
import { parsedValue, valueIn, writeValue } from "../../../shared/edits/values";
import { type ArgSpec, type Command, type CommandContext, defineCommand, type FlagSpec } from "../../command";
import { contract, editDoc, editText, type EditResult, NO_CHECK_FLAG } from "../../doc";
import { failed, usageError } from "../../errors";
import { openItem, pick, position } from "../editing";
import { SCREEN, screenOf, THEME } from "./common";

const ELEMENT: ArgSpec = { name: "element", description: "The element's number in 'theme show --screen'", required: true };
const FIELDS: readonly FlagSpec[] = [
  { name: "text", type: "string", description: "The words shown" },
  { name: "style", type: "string", description: "One of the theme's text styles" },
  { name: "align", type: "string", description: "An alignment the firmware has ('content contract' lists them); none takes it out" },
  { name: "chars", type: "number", description: "Room for characters" },
  { name: "scale", type: "number", description: "Size in times" },
  { name: "x", type: "number", description: "Across, in screen pixels" },
  { name: "y", type: "number", description: "Down, in screen pixels" },
];

async function openElement(ctx: CommandContext) {
  const { id, slug: theme, value } = await openItem(ctx, "theme");
  const screen = screenOf(value, ctx.args.required("screen"));
  const elements = elementsOf(value, screen);
  const index = position(ctx.args.required("element"), elements.length, "element");
  const spec = await contract();
  return { id, theme, value, screen, index, element: elements[index], spec, allowed: fieldsFor(spec, elements[index]) };
}

const placeOf = (text: string, screen: string, index: number) => pointOf(valueIn(parsedValue(text), atPath(screen, index)));

/** An element change, with the element's number and place afterwards. */
async function change(ctx: CommandContext, open: Awaited<ReturnType<typeof openElement>>, edit: (text: string) => string) {
  const { id, theme, screen, index } = open;
  let at: [number, number] | null = null;
  const result = await editDoc(ctx, id, (text) => {
    const next = edit(text);
    at = placeOf(next, screen, index);
    return next;
  });
  const point = at as [number, number] | null;
  return { ...result, theme, screen, element: index + 1, x: point?.[0] ?? null, y: point?.[1] ?? null };
}

const changedText = (data: EditResult & { screen: string; element: number; x: number | null; y: number | null }): string =>
  editText(`Saved element ${data.element} of ${data.screen}${data.x === null ? "" : `, at ${data.x}, ${data.y}`}.`, data);

const set = defineCommand({
  name: "theme element set",
  summary: "Change one element's words, style, size or place.",
  details: "Which of these an element has differs: 'theme show <theme> --screen <screen>' lists them. Elements are "
    + "numbered from 1 there; key paths (content get and set) count from 0. Adding and removing elements is not possible.",
  args: [THEME, SCREEN, ELEMENT],
  flags: [...FIELDS, NO_CHECK_FLAG],
  examples: ["tea-pet theme element set my_theme menu 1 --text \"MY TEA\"", "tea-pet theme element set my_theme menu 2 --x 70 --y 80"],
  changes: "content",
  run: async (ctx) => {
    const given = FIELDS.filter((f) => ctx.flags.string(f.name) !== undefined).map((f) => f.name);
    if (given.length === 0) throw usageError(`Say what to change: ${FIELDS.map((f) => `--${f.name}`).join(", ")}.`);
    const open = await openElement(ctx);
    const { value, screen, index, element, spec, allowed } = open;
    const can: string[] = [...allowed.fields, ...(allowed.position ? ["x", "y"] : [])];
    const refused = given.find((name) => !can.includes(name));
    if (refused) {
      throw failed(`Element ${index + 1} of ${screen} has no --${refused} to change. It can change: ${can.map((c) => `--${c}`).join(", ") || "nothing"}.`);
    }
    const type = String(asMap(element)["type"]);
    if (ctx.flags.string("text") === "" && spec.elementTypes[type]?.required.includes("text")) {
      throw usageError("This element needs some words.");
    }
    const stored = (key: FieldKey, typed: string): unknown => {
      if (key === "style") return pick(typed, styleNames(value), "text style");
      if (key === "align") return typed === "" || typed === "none" ? "" : pick(typed, spec.aligns, "alignment");
      return key === "text" ? typed : ctx.flags.number(key);
    };
    return change(ctx, open, (text) => {
      let out = allowed.fields.reduce((t, key) => {
        const typed = ctx.flags.string(key);
        return typed === undefined ? t : writeValue(t, [...elementPath(screen, index), key], stored(key, typed), key === "align");
      }, text);
      const [x, y] = [ctx.flags.number("x"), ctx.flags.number("y")];
      const at = placeOf(out, screen, index);
      if (at && (x !== undefined || y !== undefined)) out = moveElement(out, screen, index, [x ?? at[0], y ?? at[1]]);
      return out;
    });
  },
  text: changedText,
});

const nudge = defineCommand({
  name: "theme element nudge",
  summary: "Move an element by a few pixels.",
  args: [THEME, SCREEN, ELEMENT],
  flags: [
    { name: "dx", type: "number", default: 0, description: "Pixels to the right (negative: left)" },
    { name: "dy", type: "number", default: 0, description: "Pixels down (negative: up)" },
    NO_CHECK_FLAG,
  ],
  examples: ["tea-pet theme element nudge my_theme menu 1 --dy -4"],
  changes: "content",
  run: async (ctx) => {
    const by: [number, number] = [ctx.flags.number("dx") ?? 0, ctx.flags.number("dy") ?? 0];
    if (by[0] === 0 && by[1] === 0) throw usageError("Say how far: --dx, --dy or both.");
    const open = await openElement(ctx);
    if (!open.allowed.position) throw failed(`Element ${open.index + 1} of ${open.screen} has no place to move.`);
    return change(ctx, open, (text) => nudgeElement(text, open.screen, open.index, by));
  },
  text: changedText,
});

export const elementCommands: readonly Command[] = [set, nudge];
