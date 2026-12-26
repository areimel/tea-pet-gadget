// Looking at a theme: its colours, text styles and screens, and one screen's elements.
import { fieldsFor } from "../../../shared/edits/elementFields";
import { asMap, backgroundOptions, colourNames, describeElement, elementsOf, pointOf, screenIds, screenName, styleNames } from "../../../shared/edits/themes";
import { valueIn } from "../../../shared/edits/values";
import type { Contract } from "../../../shared/ipc/content";
import { type Command, defineCommand } from "../../command";
import { table } from "../../output";
import { itemRow, listItems, listText, originText, resolveItem, slugOfItem } from "../editing";
import { contract, openTheme, screenOf, THEME } from "./common";

const list = defineCommand({
  name: "theme list",
  summary: "List the themes and which one is used on the device.",
  examples: ["tea-pet theme list"],
  changes: "nothing",
  run: (ctx) => listItems(ctx, "theme"),
  text: (rows) => listText("theme", rows),
});

export function elementList(value: unknown, screen: string, spec: Contract) {
  return elementsOf(value, screen).map((element, i) => {
    const el = asMap(element);
    const { position, fields, readOnly } = fieldsFor(spec, element);
    const at = pointOf(el["at"]);
    return {
      number: i + 1,
      ...describeElement(element),
      x: at?.[0] ?? null,
      y: at?.[1] ?? null,
      canChange: [...fields, ...(position ? ["x", "y"] : [])],
      values: Object.fromEntries(fields.map((key) => [key, el[key] ?? null])),
      fixed: Object.fromEntries(readOnly),
    };
  });
}

const show = defineCommand({
  name: "theme show",
  summary: "Show a theme's colours, text styles and screens, or one screen's elements.",
  details: "Elements are numbered from 1, as the theme element commands take them; key paths (content get and set) "
    + "count from 0, so element 1 is elements[0].",
  args: [THEME],
  flags: [{ name: "screen", type: "string", description: "Show this screen's elements, with their numbers" }],
  examples: ["tea-pet theme show sprout", "tea-pet theme show sprout --screen menu"],
  changes: "nothing",
  run: async (ctx) => {
    const item = await resolveItem(ctx, "theme", ctx.args.required("theme"));
    const { value } = await openTheme(ctx);
    const about = { ...itemRow(item), theme: slugOfItem(item) };
    const typed = ctx.flags.string("screen");
    if (typed !== undefined) {
      const screen = screenOf(value, typed);
      return {
        ...about,
        screen,
        screenName: screenName(screen),
        background: valueIn(value, ["screens", screen, "background"]) ?? null,
        backgrounds: backgroundOptions(value).map((o) => o.value),
        textStyles: styleNames(value),
        elements: elementList(value, screen, await contract()),
      };
    }
    return {
      ...about,
      colours: colourNames(value).map((name) => ({ name, value: valueIn(value, ["colors", name]) ?? null })),
      styles: styleNames(value).map((name) => ({
        name,
        colour: valueIn(value, ["styles", name, "color"]) ?? null,
        outline: valueIn(value, ["styles", name, "outline"]) ?? null,
        scale: valueIn(value, ["styles", name, "scale"]) ?? null,
      })),
      screens: screenIds(value).map((screen) => ({
        screen,
        name: screenName(screen),
        background: valueIn(value, ["screens", screen, "background"]) ?? null,
        elements: elementsOf(value, screen).length,
      })),
    };
  },
  text: (data) => {
    const cell = (v: unknown) => (v === null || v === "" ? "-" : String(v));
    const rows = (list: readonly object[]) => table(list.map((r) => Object.values(r).map(cell))).map((l) => `  ${l}`);
    const head = `${data.name} (${data.theme}, ${originText(data)}${data.inUse ? ", in use" : ""})`;
    if ("elements" in data) {
      return [head, `${data.screenName} (${data.screen}), background ${cell(data.background)}`,
        ...(data.elements ?? []).map((e) => `  ${e.number}. ${e.title} ${e.detail}${e.x === null ? "" : ` at ${e.x}, ${e.y}`}`
          + `${e.canChange.length ? ` [can change: ${e.canChange.join(", ")}]` : ""}`)].join("\n");
    }
    return [head, "Colours:", ...rows(data.colours), "Text styles (name, colour, outline, size):", ...rows(data.styles),
      "Screens (id, name, background, elements):", ...rows(data.screens)].join("\n");
  },
});

export const showCommands: readonly Command[] = [list, show];
