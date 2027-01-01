// The --json contract and the exit codes, one process per call.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { commands, envelope, pool, sandbox, snapshot, words } from "./helpers";

const box = sandbox();
afterAll(box.remove);

/** Read-only commands that may not run here: one serves until its input ends, one asks the internet. */
const NOT_HERE = new Set(["mcp", "update check", "content validate"]);

const WITH_ARGS = [
  "content show teas", "content show title --file CREDITS.md", "content get teas teas[0].temp_c",
  "content image list pet:sprout", "content list", "tea show 1", "tea show Oolong", "pet show sprout", "pet animation list sprout",
  "pet state list sprout", "theme show sprout", "theme show sprout --screen menu", "theme layout show sprout",
  "firmware show stock", "firmware show local", "settings get notifications", "preview list --theme sprout",
  "mcp config --client cursor", "build log --tail 5", "guide --format json",
];

describe("--json on success", () => {
  it("prints one line with ok and data, for every read-only command", async () => {
    const bare = (await commands()).filter((c) => c.changes === "nothing" && !c.destructive && !NOT_HERE.has(c.name)
      && !c.args.some((a) => a.required) && !c.flags.some((f) => f.required)).map((c) => c.name);
    expect(bare.length).toBeGreaterThan(12);
    const wrong = await pool([...bare, ...WITH_ARGS], 6, async (line) => {
      try {
        const r = await box.run([...line.split(" "), "--json"]);
        const e = envelope(r);
        return r.code === 0 && e.ok === true && e.data !== undefined && e.data !== null ? null : { line, code: r.code, e };
      } catch (error) {
        return { line, error: String(error) };
      }
    });
    expect(wrong.filter(Boolean)).toEqual([]);
  });
});

describe("--json on failure", () => {
  const cases: [string, string, number, string][] = [
    ["an unknown command", "tea lst", 2, "usage"],
    ["a command group alone", "tea", 2, "usage"],
    ["a missing argument", "tea show", 2, "usage"],
    ["a missing flag", "content write teas", 2, "usage"],
    ["a bad choice", "firmware show nope", 2, "usage"],
    ["a bad number", "tea add --temp hot", 2, "usage"],
    ["an unknown option", "tea list --bogus", 2, "usage"],
    ["a number out of range", "tea show 99", 2, "usage"],
    ["an unknown tea", "tea show Nothing", 1, "not_found"],
    ["an unknown item", "content show pet:nope", 1, "not_found"],
    ["checking without the tools", "content validate", 1, "tools_missing"],
    ["building without the tools", "build run", 1, "tools_missing"],
  ];

  it.each(cases)("%s", async (_name, line, code, kind) => {
    const r = await box.run([...line.split(" "), "--json"]);
    const e = envelope(r);
    expect({ code: r.code, ok: e.ok, kind: e.error.code }).toEqual({ code, ok: false, kind });
    expect(e.error.message.length).toBeGreaterThan(5);
  });

  it("without --json the message goes to stderr, with no stack trace", async () => {
    const r = await box.run(["tea", "show", "Nothing"]);
    expect(r).toMatchObject({ code: 1, stdout: "" });
    expect(r.stderr).toContain("There is no tea 'Nothing'");
    expect(r.stderr).not.toMatch(/^\s+at /m);
  });
});

describe("destructive commands without --yes and without a terminal", () => {
  const REFUSED = [
    "tea remove Green", "tea reset", "content reset teas", "content reset pet:mine", "pet reset mine",
    "pet animation remove mine cheer", "theme reset look",
    "settings reset", "data reset", "pack import mine.zip", "tools remove", "tools repair",
    "content image get pet:sprout sprites.png --out new.png", "preview menu --out new.png", "pack export mine.zip",
  ];

  beforeAll(async () => {
    await box.ok(["pet", "duplicate", "sprout", "mine"]);
    await box.ok(["theme", "duplicate", "sprout", "look"]);
    await box.ok(["tea", "add", "--name", "Keep"]);
    await box.ok(["settings", "set", "notifications", "no"]);
    await box.ok(["content", "image", "get", "pet:sprout", "sprites.png", "--out", "new.png"]);
    await box.ok(["pack", "export", "mine.zip"]);
  });

  it.each(REFUSED)("%s", async (line) => {
    const before = snapshot(box.dir);
    const r = await box.run([...words(`tea-pet ${line}`), "--json"]);
    const lines = r.stdout.trimEnd().split("\n");
    const e = JSON.parse(lines[lines.length - 1]);
    expect({ code: r.code, kind: e.error?.code }).toEqual({ code: 2, kind: "usage" });
    expect(e.error.message).toContain("--yes");
    expect(snapshot(box.dir)).toEqual(before);
  });

  it("changes one's own pictures without asking, like Save in the app", async () => {
    for (const line of ["pet sheet mine new.png", "pet background mine new.png", "content image set pet:mine new.png"]) {
      await box.ok(line.split(" "));
    }
  });

  it("refuses device info and device install before any port is opened", async () => {
    // A port that does not exist, so that not even a fault in the question could reach a device.
    writeFileSync(join(box.dir, "none"), "");
    for (const args of [["device", "info"], ["device", "install"]]) {
      const r = await box.run([...args, "--port", join(box.dir, "none"), "--json"]);
      expect(r.code).not.toBe(0);
      expect(envelope(r).ok).toBe(false);
      expect(r.stdout).not.toContain("blocked");
    }
  });
});
