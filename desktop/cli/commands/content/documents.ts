// Listing items and reading or replacing their whole documents.
import { STALE_MESSAGE, writeContent } from "../../../electron/features/engine/contentEdit";
import { defineCommand } from "../../command";
import { confirmed } from "../../context";
import { NO_CHECK_FLAG, checkAfter, editText, findContent, store } from "../../doc";
import { parse as parseYaml } from "../../../shared/yaml";
import { CliError, notValid, usageError } from "../../errors";
import { table } from "../../output";
import { itemRow, originText, yamlMistake } from "../editing";
import { ITEM_ARG, itemOf } from "./shared";

export const list = defineCommand({
  name: "content list",
  summary: "List the teas, title cards, pets and themes.",
  details: "Origin is stock (as shipped), edited (your changed copy) or added (made by you). "
    + "In use marks what a build puts on the device: the teas, the title cards, one pet and one theme.",
  examples: ["tea-pet content list", "tea-pet content list --json"],
  changes: "nothing",
  run: async (ctx) => (await (await store(ctx)).list()).map((i) => (
    { ...itemRow(i), document: i.document, otherDocuments: i.otherDocuments, images: i.images })),
  text: (items) => table([
    ["Item", "Name", "Origin", "In use", "Files"],
    ...items.map((i) => [
      i.item, i.name, originText(i), i.inUse ? "yes" : "no",
      [i.document, ...i.otherDocuments, ...i.images].join(", "),
    ]),
  ]).join("\n"),
});

export const show = defineCommand({
  name: "content show",
  summary: "Show the text of an item's file.",
  details: "Prints the file that can be edited. With --file, prints one of the item's other files, which are read only. "
    + "With --json the result holds the revision to give to content write.",
  args: [ITEM_ARG],
  flags: [{ name: "file", type: "string", description: "Another file of the item, such as CREDITS.md" }],
  examples: ["tea-pet content show teas", "tea-pet content show pet:sprout --file CREDITS.md"],
  changes: "nothing",
  run: async (ctx) => {
    const id = itemOf(ctx);
    const item = await findContent(ctx, id);
    const content = await store(ctx);
    const file = ctx.flags.string("file") ?? item.document;
    if (file !== item.document) {
      return { item: id, file, revision: null as string | null, text: await content.readOther(id, file) };
    }
    const doc = await content.read(id);
    return { item: id, file, revision: doc.revision as string | null, text: doc.text };
  },
  // The command line adds one newline back, so the output is the file as it is.
  text: (data) => data.text.replace(/\n$/, ""),
});

export const write = defineCommand({
  name: "content write",
  summary: "Replace an item's whole file with new text.",
  details: "The text comes from a file, or from standard input with '--file -'. Get the text there is now with "
    + "content show, change it, then write it. It is saved to your own copy; content reset goes back. --revision "
    + "takes the revision that 'content show --json' gives: the change is refused if the item was changed since. "
    + "Writing over an item you already changed or added needs --revision or --yes. The text is saved even when the check then finds problems; they are "
    + "listed in the result. content set changes one value and is often easier.",
  args: [ITEM_ARG],
  flags: [
    { name: "file", type: "string", description: "The file holding the new text, or - for standard input", required: true, stdin: true },
    { name: "revision", type: "string", description: "Refuse the change unless the item still has this revision" },
    NO_CHECK_FLAG,
  ],
  examples: ["tea-pet content write teas --file teas.yaml"],
  changes: "content",
  overwrites: true,
  run: async (ctx) => {
    const id = itemOf(ctx);
    const text = await ctx.readInput(ctx.flags.required("file"));
    if (!text.trim()) throw usageError("The new text is empty, so nothing was written.");
    // Something that is not YAML at all (the wrong file, a picture) is never the item's file.
    const parsed = parseYaml(text);
    if (!parsed.ok) throw notValid(`That text is not valid YAML, so nothing was written: ${yamlMistake(parsed)}`);
    if (parsed.value === null || typeof parsed.value !== "object" || Array.isArray(parsed.value)) {
      throw notValid("That text is not a list of named settings, as every item's file is, so nothing was written.");
    }
    await findContent(ctx, id);
    const content = await store(ctx);
    const current = await content.read(id);
    const given = ctx.flags.string("revision");
    // Looked up after the read: a change made in between is then caught by the revision.
    const { origin } = await findContent(ctx, id);
    if (given === undefined && origin !== "stock" && text !== current.text) {
      await confirmed(ctx, `Write over your own ${id}? What is in it now and not in the new text is lost `
        + "(--revision from 'content show --json' says which text you started from).");
    }
    let revision = current.revision;
    try {
      const saved = await writeContent(content, id, text, given ?? revision, []);
      revision = saved.revision;
    } catch (e) {
      if (!(e instanceof Error) || e.message !== STALE_MESSAGE) throw e;
      throw new CliError("stale", `${id} has changed since that revision. Run 'tea-pet content show ${id} --json' `
        + "for the text and revision it has now, then make your change to that.");
    }
    const changed = revision !== current.revision;
    return { item: id, changed, revision, check: await checkAfter(ctx, changed) };
  },
  text: (data) => editText(`Saved ${data.item}.`, data),
});
