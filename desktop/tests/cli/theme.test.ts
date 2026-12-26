import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cli } from "./helpers";

let data = "";
beforeAll(async () => { data = await mkdtemp(join(tmpdir(), "theme-cli-")); });
afterAll(() => rm(data, { recursive: true, force: true }));

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);
async function json(...argv: string[]) {
  const r = await run(...argv, "--json");
  expect(r.code, r.out + r.err).toBe(0);
  return JSON.parse(r.out).data;
}
const show = () => json("theme", "show", "mine");
const menu = async () => (await json("theme", "show", "mine", "--screen", "menu"));

describe("theme", () => {
  it("lists, copies, chooses and shows", async () => {
    expect((await json("theme", "list"))[0]).toMatchObject({ theme: "sprout", inUse: true });
    expect((await json("theme", "duplicate", "sprout", "Mine")).theme).toBe("mine");
    expect((await json("theme", "use", "mine")).changed).toBe(true);
    const theme = await show();
    expect(theme).toMatchObject({ theme: "mine", inUse: true });
    expect(theme.colours[0]).toEqual({ name: "ink", value: "#4a352a" });
    const screen = await menu();
    expect(screen.elements[0]).toMatchObject({ number: 1, type: "text", x: 117, y: 46, canChange: ["text", "style", "align", "x", "y"] });
    expect((await run("theme", "show", "mine")).out).toContain("Text styles");
    expect((await run("theme", "show", "mine", "--screen", "Start menu")).out).toContain('1. Text "TEA PET" at 117, 46');
  });

  it("changes colours, styles and backgrounds, keeping comments", async () => {
    await json("theme", "colour", "set", "mine", "ink", "#203040");
    await json("theme", "style", "set", "mine", "text", "--colour", "sky", "--outline", "none", "--scale", "2");
    await json("theme", "style", "set", "mine", "text", "--no-scale");
    expect((await show()).styles[0].scale).toBeNull();
    await json("theme", "style", "set", "mine", "text", "--scale", "2");
    await json("theme", "screen", "set", "mine", "menu", "--background", "cream");
    const theme = await show();
    expect(theme.colours[0].value).toBe("#203040");
    expect(theme.styles[0]).toEqual({ name: "text", colour: "sky", outline: null, scale: 2 });
    expect((await menu()).background).toBe("cream");
    expect(await readFile(join(data, "content", "ui", "themes", "mine", "theme.yaml"), "utf8")).toContain("# Sprout theme:");
  });

  it("changes and moves elements by their number", async () => {
    await json("theme", "element", "set", "mine", "menu", "1", "--text", "MY TEA", "--style", "text", "--align", "left", "--x", "60");
    expect((await menu()).elements[0]).toMatchObject({ detail: '"MY TEA"', x: 60, y: 46, values: { style: "text", align: "left" } });
    expect(await json("theme", "element", "nudge", "mine", "menu", "1", "--dx", "-3", "--dy", "2")).toMatchObject({ x: 57, y: 48, element: 1 });
    const refused = await run("theme", "element", "set", "mine", "menu", "2", "--text", "X");
    expect(refused.code).toBe(1);
    expect(refused.err).toContain("It can change: --style, --x, --y.");
  });

  it("moves the labels and notice", async () => {
    await json("theme", "layout", "set", "mine", "buttons.a.angle", "-50");
    await json("theme", "layout", "set", "mine", "notice.at[1]", "180");
    const values = await json("theme", "layout", "show", "mine");
    expect(values).toContainEqual({ key: "buttons.a.angle", value: -50 });
    expect(values).toContainEqual({ key: "notice.at.1", value: 180 });
  });

  it("explains wrong names and numbers", async () => {
    for (const argv of [["show", "none_such"], ["show", "mine", "--screen", "nope"], ["colour", "set", "mine", "red", "#ff0000"],
      ["style", "set", "mine", "huge", "--scale", "2"], ["screen", "set", "mine", "menu", "--background", "nope"],
      ["layout", "set", "mine", "buttons.chars", "9"]]) {
      expect((await run("theme", ...argv)).code, argv.join(" ")).toBe(1);
    }
    const bad = await run("theme", "element", "nudge", "mine", "menu", "0", "--dx", "1");
    expect(bad.code).toBe(2);
    expect(bad.err).toContain("from 1 to 5");
  });

  it("resets", async () => {
    expect((await run("theme", "reset", "mine")).code).toBe(2);
    expect((await json("theme", "reset", "mine", "--yes")).deleted).toBe(true);
    expect((await json("theme", "list")).map((t: { theme: string }) => t.theme)).toEqual(["sprout"]);
  });
});
