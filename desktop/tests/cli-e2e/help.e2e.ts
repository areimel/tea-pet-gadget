// Help for every command and group, and --version, as real processes.
import { afterAll, describe, expect, it } from "vitest";
import { commands, pool, sandbox } from "./helpers";

const box = sandbox();
afterAll(box.remove);

describe("help", () => {
  it("lists every command from --help, -h and no arguments at all", async () => {
    const names = (await commands()).map((c) => c.name);
    expect(names.length).toBeGreaterThan(70);
    for (const args of [["--help"], ["-h"], []]) {
      const r = await box.run(args);
      expect({ code: r.code, stderr: r.stderr }).toEqual({ code: 0, stderr: "" });
      for (const name of names) expect(r.stdout).toContain(`  ${name} `);
    }
  });

  it("has a usage line naming each command", async () => {
    const all = await commands();
    const wrong = await pool(all, 8, async (c) => {
      const r = await box.run([...c.name.split(" "), "--help"]);
      const usage = r.stdout.split("\n")[0];
      const named = usage === `Usage: tea-pet ${c.name} [options]` || usage.startsWith(`Usage: tea-pet ${c.name} `);
      return r.code === 0 && r.stderr === "" && named ? null : { name: c.name, code: r.code, usage, stderr: r.stderr };
    });
    expect(wrong.filter(Boolean)).toEqual([]);
  });

  it("has help for every group of commands", async () => {
    const names = (await commands()).map((c) => c.name);
    const groups = new Set(names.flatMap((n) => n.split(" ").slice(0, -1).map((_, i, w) => w.slice(0, i + 1).join(" "))));
    expect(groups.size).toBeGreaterThan(10);
    const wrong = await pool([...groups], 8, async (group) => {
      const r = await box.run([...group.split(" "), "--help"]);
      return r.code === 0 && r.stderr === "" && r.stdout.startsWith(`Usage: tea-pet ${group} `) ? null : { group, ...r };
    });
    expect(wrong.filter(Boolean)).toEqual([]);
  });

  it("takes 'help' as a word too", async () => {
    for (const [asked, flagged] of [["help", "--help"], ["help tea", "tea --help"], ["tea help", "tea --help"], ["help tea add", "tea add --help"]]) {
      const [a, b] = [await box.run(asked.split(" ")), await box.run(flagged.split(" "))];
      expect(a).toMatchObject({ code: 0, stderr: "", stdout: b.stdout });
    }
  });

  it("shows the version", async () => {
    const r = await box.run(["--version"]);
    expect(r).toMatchObject({ code: 0, stderr: "" });
    expect(r.stdout).toMatch(/^App: \d+\.\d+\.\d+\n/);
  });
});
