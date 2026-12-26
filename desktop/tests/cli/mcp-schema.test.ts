import { describe, expect, it } from "vitest";
import { parseCommand } from "../../cli/args";
import type { CommandDoc } from "../../cli/help";
import { pictureFiles } from "../../cli/mcp/call";
import { serverEntry } from "../../cli/mcp/config";
import { toArgv, toolSpecs } from "../../cli/mcp/schema";

const doc: CommandDoc = {
  name: "thing steep add", group: "thing", groupDescription: "Things", summary: "Add.", changes: "content",
  destructive: false, overwrites: false, longRunning: false, examples: ["tea-pet thing steep add x"],
  args: [
    { name: "thing", description: "Which", required: true },
    { name: "seconds", description: "Times", type: "number", variadic: true },
  ],
  flags: [
    { name: "title", type: "string", description: "Title" },
    { name: "scale", type: "number", description: "Scale", choices: ["1", "2"], default: 2 },
    { name: "no-check", type: "boolean", description: "Skip" },
    { name: "thing", type: "string", description: "Same name as the argument", required: true },
  ],
};
const [tool] = toolSpecs([doc]);

describe("a tool made from a command", () => {
  it("has a schema from the declaration", () => {
    expect(tool.name).toBe("thing_steep_add");
    expect(tool.inputSchema.required).toEqual(["thing", "flag_thing"]);
    expect(tool.inputSchema.properties.seconds).toEqual({ type: "array", items: { type: "number" }, description: "Times" });
    expect(tool.inputSchema.properties.scale).toEqual({ type: "number", enum: [1, 2], description: "Scale", default: 2 });
    expect(tool.inputSchema.properties["no-check"]).toEqual({ type: "boolean", description: "Skip" });
    expect(tool.inputSchema.properties).not.toHaveProperty("yes");
  });

  it("asks for yes only when destructive", () => {
    const [wipe] = toolSpecs([{ ...doc, destructive: true }]);
    expect(wipe.inputSchema.required).toContain("yes");
    expect(() => toArgv(wipe, { thing: "a", flag_thing: "b" }, "/d")).toThrow(/yes: true/);
    expect(toArgv(wipe, { thing: "a", flag_thing: "b", yes: true }, "/d").argv).toContain("--yes");
  });

  it("offers yes without requiring it when a command only replaces a file", () => {
    const [save] = toolSpecs([{ ...doc, overwrites: true }]);
    expect(save.inputSchema.properties).toHaveProperty("yes");
    expect(save.inputSchema.required ?? []).not.toContain("yes");
    expect(toArgv(save, { thing: "a", flag_thing: "b" }, "/d").argv).not.toContain("--yes");
    expect(toArgv(save, { thing: "a", flag_thing: "b", yes: true }, "/d").argv).toContain("--yes");
  });

  it("keeps names apart and leaves the server itself out", () => {
    const names = toolSpecs([{ ...doc, name: "a b" }, { ...doc, name: "a_b" }, { ...doc, name: "mcp" }]).map((t) => t.name);
    expect(names).toEqual(["a_b", "a_b_2"]);
  });

  it.each([
    "plain", "two words", "-leading", "--json", "--", "-5", "a=b", "",
  ])("gives the parser back the value %j", (value) => {
    const input = { thing: value, seconds: [-5, 90], title: value, scale: 1, "no-check": true, flag_thing: value };
    const { argv } = toArgv(tool, input, "/data dir");
    expect(argv.slice(0, 3)).toEqual(["thing", "steep", "add"]);
    const parsed = parseCommand(doc, argv.slice(3));
    expect(parsed.globals).toMatchObject({ json: true, yes: false, dataDir: "/data dir" });
    expect(parsed.args).toEqual({ thing: value, seconds: [-5, 90] });
    expect(parsed.flags).toEqual({ title: value, scale: 1, "no-check": true, thing: value });
  });

  it("refuses values of the wrong kind", () => {
    expect(() => toArgv(tool, { thing: 3, flag_thing: "b" }, "/d")).toThrow(/string/);
    expect(() => toArgv(tool, { thing: "a", seconds: 3, flag_thing: "b" }, "/d")).toThrow(/list/);
  });
});

describe("helpers", () => {
  it("finds the pictures a result names", () => {
    expect(pictureFiles({ file: "a.png", files: [{ file: "b.PNG" }, "c.png", { file: "d.zip" }] })).toEqual(["a.png", "b.PNG", "c.png"]);
    expect(pictureFiles([1])).toEqual([]);
    expect(pictureFiles(null)).toEqual([]);
  });

  it("names the right program for how it runs", () => {
    const base = { execPath: "/opt/app", electron: true, platform: "linux" as const };
    expect(serverEntry({ ...base, dirname: "/opt/x/resources/app.asar/dist-electron" })).toEqual({ command: "tea-pet", args: ["mcp"] });
    expect(serverEntry({ ...base, dirname: "/repo/dist-electron", dataDir: "/d" })).toEqual({
      command: "/opt/app", args: ["/repo/dist-electron/cli.js", "mcp", "--data-dir", "/d"], env: { ELECTRON_RUN_AS_NODE: "1" },
    });
    expect(serverEntry({ ...base, platform: "win32", electron: false, dirname: "C:\\a\\resources\\app.asar\\dist-electron" }).command).toBe("/opt/app");
  });
});
