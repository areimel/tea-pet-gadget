import { describe, expect, it } from "vitest";
import type { ContentItem } from "../../shared/ipc/content";
import { loadedText } from "../../renderer/apps/build/shareModel";
import { SAVE_NOTICE } from "../../shared/edits/notice";
import { itemLabel, itemRoute } from "../../renderer/content/itemRoute";

const item = (id: ContentItem["id"], name: string): ContentItem =>
  ({ id, name, origin: "added", stockChanged: false, active: false, document: "", otherDocuments: [], images: [] });

describe("sharing content", () => {
  it("says the art is non-commercial and keeps its credit", () => {
    for (const part of ["Cup Nooble", "non-commercial", "credit"]) expect(SAVE_NOTICE.body).toContain(part);
  });
  it("names what arrived", () => {
    expect(loadedText(["teas", "pet:mochi"], [item("pet:mochi", "Mochi")])).toMatch(/^Loaded Teas, Pet: Mochi\./);
    expect(loadedText([], [])).toContain("nothing changed");
  });
});

describe("itemRoute", () => {
  it("maps each item to its section and record", () => {
    expect([itemRoute("teas"), itemRoute("title"), itemRoute("pet:mochi"), itemRoute("theme:night_sky")]).toEqual([
      { appId: "teas", recordId: null }, null, { appId: "pets", recordId: "mochi" }, { appId: "themes", recordId: "night_sky" },
    ]);
  });
  it("labels items, by folder name when the name is not known", () => {
    expect([itemLabel("title"), itemLabel("theme:sprout"), itemLabel("pet:x", "Xiao")]).toEqual(["Title cards", "Theme: sprout", "Pet: Xiao"]);
  });
});
