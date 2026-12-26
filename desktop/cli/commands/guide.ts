// `tea-pet guide`: one document that teaches the command line.
import { defineCommand, type Command, type CommandContext } from "../command";
import type { CliIo } from "../run";
import type { Guide } from "../guide";

type Format = "text" | "markdown" | "json";
type Data = Guide | { format: "text" | "markdown"; content: string };

const guide = defineCommand<Data>({
  name: "guide",
  summary: "Explain how to use tea-pet, with every command.",
  details: "Meant to be read once, by a person or an AI assistant, before using the other commands. "
    + "With --json and no --format the result is the guide as structured data.",
  flags: [{ name: "format", type: "string", description: "How to write it", choices: ["text", "markdown", "json"] }],
  examples: ["tea-pet guide", "tea-pet guide --format markdown", "tea-pet guide --format json"],
  changes: "nothing",
  run: async (ctx: CommandContext) => {
    const { buildGuide, renderGuideMarkdown, renderGuideText } = await import("../guide");
    const built = await buildGuide({ groups: (ctx.io as CliIo).registry });
    const format = (ctx.flags.string("format") ?? (ctx.json ? "json" : "text")) as Format;
    if (format === "json") return built;
    return { format, content: format === "markdown" ? renderGuideMarkdown(built) : renderGuideText(built) };
  },
  text: (data) => ("content" in data ? data.content.replace(/\n$/, "") : JSON.stringify(data, null, 2)),
});

export const commands: readonly Command[] = [guide];
