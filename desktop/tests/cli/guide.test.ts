import { describe, expect, it } from "vitest";
import { defineCommand } from "../../cli/command";
import { buildGuide, renderGuideMarkdown, renderGuideText } from "../../cli/guide";
import { commandHelp, describeCommands } from "../../cli/help";
import type { Group } from "../../cli/registry";
import { cli } from "./helpers";

const make = (name: string, extra: object = {}) => defineCommand({
  name, summary: `Does ${name}.`, examples: [`tea-pet ${name}`], changes: "nothing", run: async () => ({}), ...extra,
});

const commands = [
  make("status"),
  make("thing add", {
    changes: "content", destructive: true, longRunning: true, details: "More words.",
    args: [{ name: "name", description: "Its name", required: true }],
    flags: [{ name: "size", type: "number", description: "How big", default: 2 }],
  }),
  make("thing list"),
];
const groups: Group[] = [
  { name: "status", description: "Where things are", words: ["status"], load: async () => [commands[0]] },
  { name: "thing", description: "Things", words: ["thing"], load: async () => commands.slice(1) },
  { name: "empty", description: "Nothing yet", words: ["empty"], load: async () => [] },
];

const count = (text: string, line: string): number => text.split("\n").filter((l) => l === line).length;

describe("the guide", () => {
  it("holds every command once, in each form", async () => {
    const guide = await buildGuide({ groups, version: "1.2.3" });
    expect(guide.groups.flatMap((g) => g.commands.map((c) => c.name))).toEqual(commands.map((c) => c.name));
    const markdown = renderGuideMarkdown(guide);
    const text = renderGuideText(guide);
    for (const c of commands) {
      expect(count(markdown, `#### tea-pet ${c.name}`)).toBe(1);
      expect(count(text, `-- tea-pet ${c.name}`)).toBe(1);
    }
  });

  it("has a stable shape", async () => {
    const guide = await buildGuide({ groups, version: "1.2.3" });
    expect(Object.keys(guide)).toEqual(["product", "version", "concepts", "workflows", "rules", "exitCodes", "globalFlags", "groups"]);
    expect(guide.version).toBe("1.2.3");
    expect(guide.groups.map((g) => g.name)).toEqual(["status", "thing"]);
    const add = guide.groups[1].commands[0];
    expect(Object.keys(add)).toEqual(["name", "usage", "summary", "details", "args", "flags", "examples", "changes", "destructive", "overwrites", "longRunning"]);
    const [doc] = (await describeCommands(groups)).slice(1);
    expect(`Usage: ${add.usage}`).toBe(commandHelp(doc).split("\n")[0]);
    expect(add.args[0]).toEqual({ name: "name", description: "Its name", required: true, variadic: false, type: "string", choices: null });
    expect(add.flags[0]).toMatchObject({ name: "size", type: "number", default: 2 });
    expect(guide.exitCodes.map((e) => e.code)).toContain(4);
    expect(JSON.parse(JSON.stringify(guide))).toEqual(guide);
  });

  it("names a command in a job only when there is one", async () => {
    const guide = await buildGuide({ groups });
    const named = guide.workflows.flatMap((w) => w.steps.flatMap((s) => s.command ?? []));
    expect(named).toEqual(["status"]);
  });

  it("is printed by the command in each format", async () => {
    const real = await cli(["guide", "--format", "markdown"]);
    expect(real.code).toBe(0);
    expect(real.out).toContain("#### tea-pet guide");
    const json = await cli(["guide", "--json"]);
    expect(JSON.parse(json.out).data.groups.length).toBeGreaterThan(0);
    const plain = await cli(["guide"]);
    expect(plain.out).toContain("-- tea-pet version");
  });
});
