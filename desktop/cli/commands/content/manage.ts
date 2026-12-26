// Whole items: copy, choose, reset, and the check and contract that apply to all of them.
import { defineCommand } from "../../command";
import { NO_CHECK_FLAG, check, contract as readContract, problemLine } from "../../doc";
import { CliError, notValid } from "../../errors";
import { duplicateItem, duplicateText, resetItem, resetText, useItem, useText } from "../editing";
import { ITEM_ARG, itemOf } from "./shared";

export const reset = defineCommand({
  name: "content reset",
  summary: "Put an item back to the shipped version, or delete one you added.",
  details: "'content reset teas' brings back the shipped teas. Your changes to the item are lost. This is how one "
    + "goes back after content write, content set or a replaced picture.",
  args: [ITEM_ARG],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet content reset teas --yes", "tea-pet content reset pet:my_pet --yes"],
  changes: "content",
  destructive: true,
  run: (ctx) => resetItem(ctx, itemOf(ctx)),
  text: resetText,
});

export const duplicate = defineCommand({
  name: "content duplicate",
  summary: "Make a copy of a pet or theme under a new name.",
  details: "The name may be a folder name (mint_sprout) or a display name (\"Mint sprout\"), which is turned into one.",
  args: [ITEM_ARG, { name: "name", description: "The new pet's or theme's name", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet content duplicate pet:sprout \"Mint sprout\""],
  changes: "content",
  run: (ctx) => duplicateItem(ctx, itemOf(ctx), ctx.args.required("name")),
  text: duplicateText,
});

export const use = defineCommand({
  name: "content use",
  summary: "Choose the pet or theme that a build uses.",
  args: [{ name: "item", description: "pet:<name> or theme:<name> (content list shows them)", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet content use pet:mint_sprout"],
  changes: "content",
  run: (ctx) => useItem(ctx, itemOf(ctx)),
  text: useText,
});

export const validate = defineCommand({
  name: "content validate",
  summary: "Check all your content with the build's own checker.",
  details: "Ends with exit code 3 and lists the problems when something is wrong. Needs the checking tools.",
  examples: ["tea-pet content validate", "tea-pet content validate --json"],
  changes: "nothing",
  run: async (ctx) => {
    const result = await check(ctx);
    if (!result.ran) {
      throw new CliError("tools_missing",
        "Nothing was checked: the checking tools are not installed. Install them with 'tea-pet tools install basic'.");
    }
    if (!result.ok) {
      const lines = result.problems.map(problemLine);
      // The problems are in the message as well as the details, so a person reads them as sentences.
      throw notValid(["Your content has mistakes.", ...lines].join("\n"), { problems: result.problems, warnings: result.warnings });
    }
    return result;
  },
  text: (data) => ["Your content is fine.", ...data.warnings.map((w) => `Warning: ${w}`)].join("\n"),
});

export const contract = defineCommand({
  name: "content contract",
  summary: "Show what themes and pets may use: screens, value slots, actions, states and limits.",
  examples: ["tea-pet content contract --json"],
  changes: "nothing",
  run: () => readContract(),
});
