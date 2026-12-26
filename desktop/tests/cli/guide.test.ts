import { describe, expect, it } from "vitest";
import { defineCommand } from "../../cli/command";
import { buildGuide, INSTRUCTIONS, renderGuideMarkdown, renderGuideText } from "../../cli/guide";
import { CONCEPTS, RULES } from "../../cli/guide/frame";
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
    expect(add.args[0]).toEqual({ name: "name", description: "Its name", required: true, variadic: false, type: "string", choices: null, note: "Its name (needed)" });
    expect(add.flags[0]).toMatchObject({ name: "size", type: "number", default: 2 });
    expect(guide.exitCodes.map((e) => e.code)).toContain(4);
    expect(JSON.parse(JSON.stringify(guide))).toEqual(guide);
  });

  it("shows the real usage line of each command a job names", async () => {
    const guide = await buildGuide({ groups, workflows: [{ title: "Do", steps: [{ text: "Add it.", command: "thing add" }, { text: "Wait." }] }] });
    expect(guide.workflows[0].steps).toEqual([
      { text: "Add it.", command: "thing add", usage: "tea-pet thing add <name> [options]" },
      { text: "Wait.", command: null, usage: null },
    ]);
    expect(renderGuideMarkdown(guide)).toContain("1. Add it. `tea-pet thing add <name> [options]`\n2. Wait.");
    expect((await buildGuide({ groups })).workflows).toEqual([]);
  });

  it("refuses a job that names a command which does not exist", async () => {
    const workflows = [{ title: "Do", steps: [{ text: "Go.", command: "thing fly" }] }];
    await expect(buildGuide({ groups, workflows })).rejects.toThrow("thing fly");
  });

  it("names only real commands, in the jobs and in its sentences", async () => {
    const guide = await buildGuide();            // throws for a job naming a command that is gone
    const names = guide.groups.flatMap((g) => g.commands.map((c) => c.name));
    for (const step of guide.workflows.flatMap((w) => w.steps)) expect(step.usage).toContain(`tea-pet ${step.command}`);
    const prose = [INSTRUCTIONS, ...RULES, ...CONCEPTS.map((c) => c.text)].join("\n");
    const quoted = [...prose.matchAll(/'([a-z]+(?: [a-z]+)+)(?: --[a-z-]+)?'/g)].map((m) => m[1]);
    expect(quoted.length).toBeGreaterThan(1);
    for (const name of quoted) expect(names.some((n) => name === n || name.startsWith(`${n} `)), name).toBe(true);
  });

  it("shows flags as help does", async () => {
    const guide = await buildGuide();
    expect(guide.globalFlags.map((f) => f.display)).toEqual(["--json", "--data-dir <folder>", "-y, --yes", "--verbose", "-h, --help", "--version"]);
    const markdown = renderGuideMarkdown(guide);
    expect(markdown).toContain("- `--data-dir <folder>`:");
    expect(markdown).toContain("- `-y, --yes`:");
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
