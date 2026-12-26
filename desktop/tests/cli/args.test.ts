import { describe, expect, it } from "vitest";
import { matchCommand, parseCommand, parseGlobals, suggest } from "../../cli/args";

const names = ["tea list", "tea add", "tea steep add", "version"];
const command = {
  name: "tea steep add",
  args: [
    { name: "tea", description: "", required: true },
    { name: "seconds", description: "", type: "number" as const, variadic: true },
  ],
  flags: [
    { name: "at", type: "number" as const, description: "" },
    { name: "unit", type: "string" as const, description: "", choices: ["s", "min"], default: "s" },
    { name: "quiet", type: "boolean" as const, description: "" },
  ],
};

describe("matching a command", () => {
  it("takes the longest name and leaves the rest", () => {
    expect(matchCommand(["tea", "steep", "add", "Sencha", "--at", "1"], names))
      .toEqual({ name: "tea steep add", rest: ["Sencha", "--at", "1"] });
  });

  it("skips global options before the name", () => {
    expect(matchCommand(["--data-dir", "/x", "--json", "tea", "list"], names))
      .toEqual({ name: "tea list", rest: ["--data-dir", "/x", "--json"] });
  });

  it("finds nothing for a mistyped name and suggests one", () => {
    expect(matchCommand(["tee", "list"], names)).toBeNull();
    expect(suggest("tee list", names)).toBe("tea list");
    expect(suggest("completely different words", names)).toBeUndefined();
  });
});

describe("parsing", () => {
  it("coerces numbers, keeps negative ones and applies defaults", () => {
    const parsed = parseCommand(command, ["Sencha", "-5", "10", "--at=-2", "--quiet", "-y"]);
    expect(parsed.args).toEqual({ tea: "Sencha", seconds: [-5, 10] });
    expect(parsed.flags).toEqual({ at: -2, unit: "s", quiet: true });
    expect(parsed.globals).toMatchObject({ yes: true, json: false });
  });

  it("takes a negative number as a flag's value", () => {
    expect(parseCommand(command, ["x", "--at", "-3"]).flags.at).toBe(-3);
  });

  it.each([
    [["x", "--nope"], "Unknown option '--nope'"],
    [["x", "--at"], "--at needs a value"],
    [["x", "--at", "--quiet"], "--at needs a value"],
    [["x", "--quiet=yes"], "--quiet does not take a value"],
    [["x", "--at", "soon"], "--at must be a number"],
    [["x", "ten"], "<seconds> must be a number"],
    [["x", "--unit", "h"], "--unit must be one of: s, min"],
    [[], "needs <tea>"],
  ])("refuses %j", (rest, message) => {
    expect(() => parseCommand(command, rest)).toThrow(message);
  });

  it("does not demand arguments when help was asked for", () => {
    expect(parseCommand(command, ["--help"]).globals.help).toBe(true);
  });

  it("refuses an extra argument and a missing needed flag", () => {
    expect(() => parseCommand({ name: "version" }, ["extra"])).toThrow("does not take 'extra'");
    expect(() => parseCommand({ name: "go", flags: [{ name: "to", type: "string", description: "", required: true }] }, []))
      .toThrow("needs --to");
  });

  it("reads the data folder option", () => {
    expect(parseGlobals(["--data-dir=/x", "-h"])).toMatchObject({ dataDir: "/x", help: true });
  });
});
