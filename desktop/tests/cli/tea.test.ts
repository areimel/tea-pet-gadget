import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cli } from "./helpers";

let data = "";
beforeAll(async () => { data = await mkdtemp(join(tmpdir(), "tea-cli-")); });
afterAll(() => rm(data, { recursive: true, force: true }));

const run = (...argv: string[]) => cli([...argv, "--data-dir", data]);
async function json(...argv: string[]) {
  const r = await run(...argv, "--json");
  expect(r.code, r.out + r.err).toBe(0);
  return JSON.parse(r.out).data;
}
const names = async () => (await json("tea", "list")).map((t: { name: string }) => t.name);
const file = () => readFile(join(data, "content", "teas.yaml"), "utf8");

describe("tea", () => {
  it("lists and shows the shipped teas, numbered from 1", async () => {
    const teas = await json("tea", "list");
    expect(teas[0]).toMatchObject({ number: 1, name: "Green", tempC: 80 });
    expect(teas[2].steepTimes[0]).toBe("0:20");
    expect(await json("tea", "show", "3")).toEqual(teas[2]);
    expect(await json("tea", "show", "oolong")).toEqual(teas[2]);
    expect((await run("tea", "show", "Oolong")).out).toContain("Steep 1: 20 s (0:20)");
  });

  it("adds with fields and makes the name unique, keeping comments", async () => {
    const added = await json("tea", "add", "--name", "Green", "--temp", "70", "--steeps", "60,90");
    expect(added.tea).toMatchObject({ number: 7, name: "Green 2", tempC: 70, steeps: [60, 90] });
    expect(added.changed).toBe(true);
    expect((await json("tea", "add")).tea.name).toBe("New tea");
    expect(await file()).toContain("# Tea presets for the Tea Pet Gadget.");
  });

  it("sets, moves, duplicates and removes", async () => {
    expect((await json("tea", "set", "7", "--name", "Sencha", "--temp", "75", "--steeps", "30,20")).tea)
      .toMatchObject({ number: 7, name: "Sencha", tempC: 75, steeps: [30, 20] });
    expect((await json("tea", "move", "Sencha", "1")).tea.number).toBe(1);
    expect((await json("tea", "show", "1")).name).toBe("Sencha");
    expect((await json("tea", "duplicate", "1")).tea).toMatchObject({ number: 2, name: "Sencha 2" });
    expect((await run("tea", "remove", "Sencha 2")).code).toBe(2);
    expect(await names()).toContain("Sencha 2");
    expect((await json("tea", "remove", "Sencha 2", "--yes")).removed).toMatchObject({ number: 2, name: "Sencha 2", tempC: 75 });
    expect(await names()).not.toContain("Sencha 2");
  });

  it("edits steeps by number", async () => {
    expect((await json("tea", "steep", "add", "Sencha")).tea.steeps).toEqual([30, 20, 20]);
    expect((await json("tea", "steep", "add", "Sencha", "--seconds", "45")).tea.steeps).toEqual([30, 20, 20, 45]);
    expect((await json("tea", "steep", "set", "Sencha", "1", "35")).tea.steeps).toEqual([35, 20, 20, 45]);
    expect(await json("tea", "steep", "remove", "Sencha", "2"))
      .toMatchObject({ item: "teas", removed: { steep: 2, seconds: 20 }, tea: { steeps: [35, 20, 45] } });
    const bad = await run("tea", "steep", "set", "Sencha", "4", "10");
    expect(bad.code).toBe(2);
    expect(bad.err).toContain("from 1 to 3");
  });

  it("explains a wrong name or number", async () => {
    const bad = await run("tea", "show", "Mate");
    expect(bad.code).toBe(1);
    expect(bad.err).toContain("There is no tea 'Mate'. The teas are: Sencha");
    expect((await run("tea", "show", "99")).code).toBe(2);
    expect((await run("tea", "set", "1")).code).toBe(2);
    expect((await run("tea", "add", "--steeps", "a,b")).code).toBe(2);
  });

  it("puts the shipped teas back", async () => {
    expect((await run("tea", "reset")).code).toBe(2);
    expect(await json("tea", "reset", "--yes")).toMatchObject({ item: "teas", changed: true, deleted: false });
    expect(await names()).toEqual(["Green", "White", "Oolong", "Black", "Sheng Puerh", "Shou Puerh"]);
    expect((await json("tea", "reset", "--yes")).changed).toBe(false);
  });
});
