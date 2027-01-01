import { describe, expect, it } from "vitest";
import { changesModel, type ChangesInput } from "../../renderer/home/changesModel";
import type { Baseline } from "../../shared/ipc/content";

const baseline: Baseline = {
  from: "installed", version: "v9.8.7", installedAt: 1, teas: "", pet: null, theme: null,
  changedItems: [], sourceChanged: false, contentKnown: true,
};
const change = { key: "tea:0:temp", tea: "Oolong", what: "Oolong, water", from: "90 °C", to: "85 °C", undo: null };
const model = (over: Partial<ChangesInput>) =>
  changesModel({ baseline, changes: [], known: true, names: new Map(), status: "idle", ...over });

describe("changesModel", () => {
  it("lists tea changes and counts them", () => {
    expect(model({ changes: [change] })).toMatchObject({ title: "Not on your gadget yet", badge: "1 change", nothingToInstall: false });
    expect(model({ changes: [change, { ...change, key: "x" }] }).badge).toBe("2 changes");
  });

  it("adds a row for a changed pet, theme or title", () => {
    const m = model({ baseline: { ...baseline, changedItems: ["pet:sprout", "title"] }, names: new Map([["pet:sprout", "Sprout"]]) });
    expect(m.rows).toEqual([
      { kind: "item", key: "pet:sprout", what: "Pet: Sprout has changes", open: { appId: "pets", recordId: "sprout" } },
      { kind: "item", key: "title", what: "Title cards have changes", open: null },
    ]);
  });

  it("does not claim the gadget is up to date", () => {
    expect(model({})).toMatchObject({ title: "No changes since your last install", nothingToInstall: true });
    expect(model({ baseline: { ...baseline, from: "stock" } })).toMatchObject({ title: "Nothing changed yet", nothingToInstall: false });
  });

  it("still offers an install when the firmware is newer or nothing is known", () => {
    const newer = model({ baseline: { ...baseline, sourceChanged: true } });
    expect(newer.nothingToInstall).toBe(false);
    expect(newer.sourceNote).toContain("newer");
    expect(model({ baseline: null }).nothingToInstall).toBe(false);
    expect(model({ known: false }).nothingToInstall).toBe(false);
  });

  it("says what it compares with when the installed content is not known", () => {
    const unknown = { ...baseline, sourceChanged: true, contentKnown: false };
    const note = "Compared with the original teas of this app; your gadget has firmware v9.8.7.";
    expect(model({ baseline: unknown })).toMatchObject({ title: "Changes", nothingToInstall: false, sourceNote: note });
    expect(model({ baseline: unknown }).empty).not.toMatch(/since (the|your) last install/i);
    expect(model({ baseline: unknown, changes: [change] })).toMatchObject({ title: "Changes from the original teas", sourceNote: note });
  });

  it("says a run is in progress", () => {
    expect(model({ status: "installing" })).toMatchObject({ title: "Installing", badge: "In progress" });
    expect(model({ status: "building" })).toMatchObject({ title: "Building", badge: "In progress" });
  });
});
