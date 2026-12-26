// Every example in the help that only reads or edits content, run in the guide's order.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { commands, sandbox, words } from "./helpers";

const box = sandbox();
afterAll(box.remove);

/** These install, download, build, serve or touch a device. */
const NOT_RUN = new Set([
  "tools install", "tools repair", "tools remove", "build run", "firmware fetch", "device info", "device install",
  "update check", "update download", "update install", "mcp",
]);
/** These fail here for a good reason: no checking tools, no newer version known. */
const EXPECTED: Record<string, number> = {
  "tea-pet content validate": 1, "tea-pet content validate --json": 1, "tea-pet update skip": 1,
};
/** A known fault, held by bugs.e2e.ts. */
const BROKEN = new Set(["tea-pet content write pet:sprout --file - --revision 3f2a9c"]);

/** What the examples take for granted: a pet, a theme and a tea of one's own, and some files. */
async function prepare(args: string[]): Promise<void> {
  const has = async (kind: "pet" | "theme", name: string) =>
    (await box.ok<Record<string, string>[]>([kind, "list"])).some((row) => row[kind] === name);
  const duplicating = args.includes("duplicate");
  for (const [kind, name] of [["pet", "my_pet"], ["theme", "my_theme"]] as const) {
    const uses = args.some((a) => a === name || a === `${kind}:${name}`);
    if (uses && !(await has(kind, name))) await box.ok([kind, "duplicate", "sprout", name]);
    if (duplicating && args.includes(`My ${kind}`) && (await has(kind, name))) await box.ok([kind, "reset", name, "--yes"]);
  }
  if (args.includes("Sencha") && args.includes("remove")) await box.ok(["tea", "add", "--name", "Sencha"]);
}

describe("help examples", () => {
  it("all run as written", async () => {
    const teas = await box.ok(["content", "show", "teas"]);
    writeFileSync(join(box.dir, "teas.yaml"), teas.text);
    for (const [item, image, file] of [
      ["pet:sprout", "sprites.png", "new-sheet.png"], ["pet:sprout", "sprites.png", "frames.png"],
      ["pet:sprout", "background.png", "meadow.png"], ["theme:sprout", "button.png", "button.png"],
    ]) await box.ok(["content", "image", "get", item, image, "--out", file]);

    const failed: unknown[] = [];
    let ran = 0;
    for (const command of await commands()) {
      if (NOT_RUN.has(command.name)) continue;
      for (const example of command.examples) {
        if (BROKEN.has(example) || example.includes("~")) continue;
        const args = words(example);
        await prepare(args);
        const r = await box.run(args);
        ran++;
        if (r.code !== (EXPECTED[example] ?? 0)) failed.push({ example, code: r.code, said: r.stderr || r.stdout.slice(0, 300) });
      }
    }
    expect(failed).toEqual([]);
    expect(ran).toBeGreaterThan(80);
  });
});
