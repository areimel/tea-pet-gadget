import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { creditLine, footerItems, type FooterInput } from "../renderer/shell/footerModel";
import type { Baseline } from "../shared/ipc/content";

const installed: Baseline = {
  from: "installed", version: "v9.8.7", installedAt: 1, teas: "", pet: null, theme: null,
  changedItems: [], sourceChanged: false, contentKnown: true,
};
const base: FooterInput = { link: "unknown", baseline: null, status: null, credit: "Art by someone" };
const texts = (over: Partial<FooterInput>) =>
  footerItems({ ...base, ...over }).map((i) => (i.kind === "gap" ? "|" : i.text));

describe("footerItems", () => {
  it("says only what USB shows about the device", () => {
    expect(texts({ link: "one" })).toEqual(["Device plugged in by USB", "|", "Art by someone"]);
    expect(texts({ link: "none" })).toEqual(["No device plugged in", "|", "Art by someone"]);
    expect(texts({ link: "several" })).toEqual(["Several devices plugged in", "|", "Art by someone"]);
    expect(texts({ link: "unknown" })).toEqual(["|", "Art by someone"]);
  });

  it("lights the device item only when one or more are present", () => {
    const online = (link: FooterInput["link"]) => {
      const first = footerItems({ ...base, link })[0];
      return first?.kind === "device" ? first.online : undefined;
    };
    expect([online("one"), online("several"), online("none"), online("unknown")]).toEqual([true, true, false, undefined]);
  });

  it("never names the board or claims a version read from the device", () => {
    for (const link of ["none", "one", "several", "unknown"] as const) {
      const all = texts({ link, baseline: installed, status: "Saved on this computer" }).join(" ");
      expect(all).not.toMatch(/stopwatch|m5stack|connected|firmware/i);
    }
  });

  it("shows the installed version as what this app installed, and only then", () => {
    expect(texts({ baseline: installed })).toEqual(["Last installed from this app: v9.8.7", "|", "Art by someone"]);
    expect(texts({ baseline: { ...installed, from: "stock" } })).toEqual(["|", "Art by someone"]);
    expect(texts({ baseline: { ...installed, version: null } })).toEqual(["|", "Art by someone"]);
  });

  it("puts the status and then the credit after the gap", () => {
    expect(texts({ link: "one", baseline: installed, status: "Saved on this computer" })).toEqual([
      "Device plugged in by USB", "Last installed from this app: v9.8.7", "|", "Saved on this computer", "Art by someone",
    ]);
  });

  it("leaves out an empty credit", () => {
    expect(texts({ credit: "" })).toEqual(["|"]);
  });
});

describe("creditLine", () => {
  it("is the text under the Credit line heading", () => {
    expect(creditLine("# C\n\n## Credit line\n\nArt - By: X\n\n## Next\n\nno\n")).toBe("Art - By: X");
    expect(creditLine("# C\n\n## Credit line\n\n## Next\n\nno\n")).toBe("");
    expect(creditLine("# C\n")).toBe("");
  });

  it("is found in the repository's CREDITS.md", () => {
    const md = readFileSync(fileURLToPath(new URL("../../CREDITS.md", import.meta.url)), "utf8");
    expect(creditLine(md)).toContain("Cup Nooble");
  });
});
