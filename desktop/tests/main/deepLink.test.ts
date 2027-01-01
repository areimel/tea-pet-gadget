import { describe, expect, it } from "vitest";
import { argvLink, parseDeepLink } from "../../electron/features/deepLinkParse";

const ID = "0123456789abcdef";

describe("parseDeepLink", () => {
  it("parses the known forms", () => {
    expect(parseDeepLink("tea-pet-studio://help")).toEqual({ view: "help" });
    expect(parseDeepLink("tea-pet-studio://home")).toEqual({ view: "home" });
    expect(parseDeepLink("tea-pet-studio://settings")).toEqual({ view: "settings" });
    expect(parseDeepLink("tea-pet-studio://open/teas")).toEqual({ view: "app", appId: "teas" });
    expect(parseDeepLink(`tea-pet-studio://open/teas/${ID}`)).toEqual({ view: "app", appId: "teas", recordId: ID });
  });
  it("accepts a trailing slash and any scheme case", () => {
    expect(parseDeepLink("TEA-PET-STUDIO://open/pets/")).toEqual({ view: "app", appId: "pets" });
    expect(parseDeepLink("tea-pet-studio://home/")).toEqual({ view: "home" });
  });
  it("rejects other schemes and unknown hosts", () => {
    for (const u of ["https://open/teas", "other://open/teas", "tea-pet-studio://delete/notes", "tea-pet-studio://", "tea-pet-studio:open/teas", "", "notes"]) {
      expect(parseDeepLink(u)).toBeNull();
    }
  });
  it("rejects bad app ids and record ids", () => {
    for (const u of [
      "tea-pet-studio://open/", "tea-pet-studio://open/Notes", "tea-pet-studio://open/1notes", "tea-pet-studio://open/no_tes",
      `tea-pet-studio://open/${"a".repeat(33)}`, "tea-pet-studio://open/teas/xyz", `tea-pet-studio://open/teas/${ID}0`,
      "tea-pet-studio://open/%6eotes", "tea-pet-studio://open/../etc",
    ]) expect(parseDeepLink(u)).toBeNull();
  });
  it("rejects extra segments, queries, fragments and long input", () => {
    for (const u of [
      `tea-pet-studio://open/teas/${ID}/more`, "tea-pet-studio://home/x", "tea-pet-studio://help/x", "tea-pet-studio://settings/x",
      "tea-pet-studio://open/teas?x=1", "tea-pet-studio://open/teas#top", `tea-pet-studio://open/${"a".repeat(300)}`,
      "tea-pet-studio://open/teas ", "tea-pet-studio://open/no tes",
    ]) expect(parseDeepLink(u)).toBeNull();
  });
  it("never throws on non-strings", () => {
    expect(parseDeepLink(undefined as unknown as string)).toBeNull();
    expect(parseDeepLink(42 as unknown as string)).toBeNull();
  });
});

describe("argvLink", () => {
  it("finds the first deep link, skipping the executable, flags and other arguments", () => {
    expect(argvLink(["tea-pet-studio://settings", "--no-sandbox", ".", "tea-pet-studio://bad", "tea-pet-studio://open/styleguide", "tea-pet-studio://home"]))
      .toEqual({ view: "app", appId: "styleguide" });
    expect(argvLink(["app", "notes.md", "https://open/teas"])).toBeNull();
  });
  it("stops at a -- separator", () => {
    expect(argvLink(["app", "--", "tea-pet-studio://home"])).toBeNull();
  });
});
