// Whole items: copy, choose, reset, and the check and contract that apply to all of them.
import { duplicateContent, resetContent, setActiveContent } from "../../../electron/features/engine/contentEdit";
import { nameFromSlug } from "../../../electron/features/engine/contentRules";
import { isContentSlug } from "../../../shared/ipc/content";
import { slugFrom } from "../../../shared/edits/slug";
import { defineCommand } from "../../command";
import { NO_CHECK_FLAG, check, editText, store } from "../../doc";
import { CliError, cancelled, notValid, usageError } from "../../errors";
import { findContent, readValue, sentence, slugOfId } from "../editing";
import { ITEM_ARG, itemOf, problemLine } from "./shared";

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
  run: async (ctx) => {
    const id = itemOf(ctx);
    const item = await findContent(ctx, id);
    if (item.origin === "stock") return { item: id, changed: false, deleted: false, check: null };
    const deleted = item.origin === "added";
    const question = deleted
      ? `Delete ${item.name} (${id})? It cannot be brought back.`
      : `Throw away your changes to ${item.name} (${id}) and go back to the shipped version?`;
    if (!(await ctx.confirm(question))) throw cancelled();
    await resetContent(await store(ctx), id);
    return { item: id, changed: true, deleted, check: ctx.flags.boolean(NO_CHECK_FLAG.name) ? null : await check(ctx) };
  },
  text: (data) => editText(data.deleted ? `Deleted ${data.item}.` : `${data.item} is as shipped again.`, data),
});

export const duplicate = defineCommand({
  name: "content duplicate",
  summary: "Make a copy of a pet or theme under a new name.",
  details: "The name may be a folder name (mint_sprout) or a display name (\"Mint sprout\"), which is turned into one.",
  args: [ITEM_ARG, { name: "name", description: "The new pet's or theme's name", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet content duplicate pet:sprout \"Mint sprout\""],
  changes: "content",
  run: async (ctx) => {
    const from = itemOf(ctx);
    const typed = ctx.args.required("name");
    const slug = isContentSlug(typed) ? typed : slugFrom(typed);
    if (!slug) throw usageError(`'${typed}' cannot be used as a name. Use letters and digits, starting with a letter.`);
    await findContent(ctx, from);
    if (from === "teas" || from === "title") throw usageError("Only a pet or a theme can be copied.");
    if ((await (await store(ctx)).list()).some((i) => i.id === `${from.slice(0, from.indexOf(":"))}:${slug}`)) {
      throw new CliError("failed", `There is already a ${from.slice(0, from.indexOf(":"))} called ${slug}.`);
    }
    await readValue(ctx, from);
    const item = await sentence(async () => duplicateContent(await store(ctx), from, slug));
    return {
      item, from, name: nameFromSlug(slugOfId(item)), changed: true,
      check: ctx.flags.boolean(NO_CHECK_FLAG.name) ? null : await check(ctx),
    };
  },
  text: (data) => editText(`Copied ${data.from} to ${data.item}.`, data),
});

export const use = defineCommand({
  name: "content use",
  summary: "Choose the pet or theme that a build uses.",
  args: [{ name: "item", description: "pet:<name> or theme:<name> (content list shows them)", required: true }],
  flags: [NO_CHECK_FLAG],
  examples: ["tea-pet content use pet:mint_sprout"],
  changes: "content",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const before = await findContent(ctx, id);
    if (id === "teas" || id === "title") throw usageError("Only a pet or a theme can be chosen. The teas and title cards are always used.");
    if (!before.active) await setActiveContent(await store(ctx), id);
    const changed = !before.active;
    return { item: id, inUse: true, changed, check: changed && !ctx.flags.boolean(NO_CHECK_FLAG.name) ? await check(ctx) : null };
  },
  text: (data) => (data.changed ? editText(`A build now uses ${data.item}.`, data) : `A build already uses ${data.item}.`),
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
  run: async () => {
    const { readContract } = await import("../../../electron/features/engine/source");
    const { sourceDir } = await import("../../../electron/features/engine/workspace");
    return readContract(sourceDir());
  },
});
