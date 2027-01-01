import { describe, expect, it } from "vitest";
import { COMMAND_ID } from "../shared/commands";
import { APPS } from "../renderer/apps/registry";
import { home } from "../renderer/home/homeDefinition";
import { activeCommands } from "../renderer/shell/commandTable";

describe("Home", () => {
  it("is kept out of the registry", () => {
    expect(APPS.map((a) => a.id)).not.toContain(home.id);
  });
  it("owns save, undo and redo without clashing with the shell or the sections", () => {
    expect(home.commands?.map((c) => c.id)).toEqual(["home.save", "home.undo", "home.redo"]);
    for (const c of home.commands ?? []) expect(c.id).toMatch(COMMAND_ID);
    const all = activeCommands(home, APPS);
    const accels = all.flatMap((c) => (c.accelerator ? [c.accelerator] : []));
    expect(new Set(accels).size).toBe(accels.length);
  });
});
