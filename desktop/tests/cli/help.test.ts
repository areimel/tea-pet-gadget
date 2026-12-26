import { describe, expect, it } from "vitest";
import { GLOBAL_FLAGS } from "../../cli/args";
import { defineCommand } from "../../cli/command";
import { commandHelp, describeCommands, listHelp } from "../../cli/help";
import { GROUPS, type Group } from "../../cli/registry";

const add = defineCommand({
  name: "tea add", summary: "Add a tea.", changes: "content", destructive: true,
  args: [{ name: "name", description: "Its name", required: true }],
  flags: [{ name: "heat", type: "number", description: "Temperature", default: 80 }],
  examples: ["tea-pet tea add Sencha"],
  run: async () => null,
});
const fake: Group[] = [{ name: "tea", description: "Teas", words: ["tea"], load: async () => [add] }];

describe("help", () => {
  it("lists commands under their group", async () => {
    const docs = await describeCommands(fake);
    expect(listHelp(docs)).toContain("Teas:\n  tea add  Add a tea.");
    expect(listHelp(docs, "tea")).toContain("Usage: tea-pet tea <command>");
  });

  it("shows usage, arguments, options and examples", async () => {
    const [doc] = await describeCommands(fake);
    const text = commandHelp(doc);
    expect(text).toContain("Usage: tea-pet tea add <name> [options]");
    expect(text).toContain("--heat <number>  Temperature (default: 80)");
    expect(text).toContain("needs --yes");
    expect(text).toContain("Examples:\n  tea-pet tea add Sencha");
    expect(doc).toMatchObject({ group: "tea", destructive: true, longRunning: false });
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });
});

// Holds for every command anyone adds.
describe("the real registry", () => {
  it("has well-formed declarations", async () => {
    const seen = new Set<string>();
    const global = new Set(GLOBAL_FLAGS.map((f) => f.name));
    for (const group of GROUPS) {
      for (const command of await group.load()) {
        expect(seen.has(command.name), `${command.name} twice`).toBe(false);
        seen.add(command.name);
        expect(group.words, command.name).toContain(command.name.split(" ")[0]);
        expect(command.summary.endsWith("."), `${command.name} summary`).toBe(true);
        expect(command.examples.length, `${command.name} examples`).toBeGreaterThan(0);
        for (const flag of command.flags ?? []) expect(global.has(flag.name), `${command.name} --${flag.name}`).toBe(false);
        const args = command.args ?? [];
        args.forEach((arg, i) => {
          if (arg.variadic) expect(i, `${command.name} <${arg.name}>`).toBe(args.length - 1);
          if (arg.required && i > 0) expect(args[i - 1].required, `${command.name} <${arg.name}>`).toBe(true);
        });
      }
    }
    expect(seen).toContain("version");
  });
});
