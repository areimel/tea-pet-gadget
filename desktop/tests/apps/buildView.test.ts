import { describe, expect, it } from "vitest";
import { buildModel, elapsedText, isRunning, problemGroups } from "../../renderer/apps/build/buildViewModel";
import { appendLines, isAtBottom, LOG_LIMIT } from "../../renderer/apps/build/logModel";
import type { BuildPhase, BuildState } from "../../shared/ipc/build";
import type { ContentId, ValidationError } from "../../shared/ipc/content";
import type { ToolchainState } from "../../shared/ipc/toolchain";

const state = (over: Partial<BuildState> = {}): BuildState => ({
  phase: "idle", workspace: { sourceVersion: "s", sourceCommit: "c", firmwareVersion: "f" },
  firstBuild: false, startedAt: null, compiled: 0, validation: null, error: null, upToDate: false, ...over,
});
const tools = (over: Partial<ToolchainState> = {}): ToolchainState => ({
  level: "full", phase: "idle", target: null, step: null, progress: null, detail: null, diskBytes: null, error: null, ...over,
});
const problem = (contentId: ContentId | null, file: string): ValidationError => ({ file, contentId, keyPath: "", message: "wrong" });

describe("build panel", () => {
  it("builds only with full, idle tools", () => {
    expect(buildModel(state(), tools(), 0)).toMatchObject({ canBuild: true, reason: null, offerSetup: false });
    for (const level of ["none", "basic"] as const) {
      expect(buildModel(state(), tools({ level }), 0)).toMatchObject({ canBuild: false, offerSetup: true, reason: "Building needs the build tools." });
    }
    expect(buildModel(state(), tools({ phase: "installing" }), 0)).toMatchObject({ canBuild: false, offerSetup: false });
    expect(buildModel(state(), tools({ phase: "removing" }), 0).canBuild).toBe(false);
    expect(buildModel(state(), null, 0)).toMatchObject({ canBuild: false, offerSetup: false });
  });

  it("does not call itself ready while something stops a build", () => {
    expect(buildModel(state(), tools({ level: "basic" }), 0).phaseText).toBe("Not ready to build yet");
    expect(buildModel(state(), tools(), 0).phaseText).toBe("Ready to build");
  });

  it.each([
    ["preparing", "Preparing"], ["validating", "Checking your content"], ["compiling", "Compiling"], ["packaging", "Packaging"],
  ] as [BuildPhase, string][])("is running while %s", (phase, words) => {
    const s = state({ phase, startedAt: 1000 });
    expect(isRunning(s)).toBe(true);
    expect(buildModel(s, tools(), 66_000)).toMatchObject({ phaseText: words, running: true, canBuild: false, reason: null, elapsed: "1:05" });
  });

  it.each([["idle", "Ready to build"], ["done", "Done"], ["failed", "The build failed"], ["cancelled", "Build cancelled"]] as [BuildPhase, string][])(
    "is not running when %s", (phase, words) => {
      expect(buildModel(state({ phase, startedAt: 1000 }), tools(), 5000)).toMatchObject({ phaseText: words, running: false, elapsed: null, canBuild: true });
    });

  it("counts compiled files and warns about a first build", () => {
    expect(buildModel(state(), tools(), 0)).toMatchObject({ compiled: null, firstBuildNote: null });
    expect(buildModel(state({ compiled: 1 }), tools(), 0).compiled).toBe("1 file compiled");
    expect(buildModel(state({ compiled: 12, firstBuild: true }), tools(), 0))
      .toMatchObject({ compiled: "12 files compiled", firstBuildNote: "The first build takes longer." });
  });

  it("says whether the firmware matches the content", () => {
    expect(buildModel(state({ phase: "done", upToDate: true }), tools(), 0).result).toBe("ready");
    expect(buildModel(state({ phase: "idle", upToDate: true }), tools(), 0).result).toBe("ready");
    expect(buildModel(state({ phase: "done" }), tools(), 0).result).toBe("changed");
    expect(buildModel(state(), tools(), 0).result).toBeNull();
    expect(buildModel(state({ phase: "failed", upToDate: true }), tools(), 0).result).toBeNull();
  });

  it("shows the error only for a failed build", () => {
    expect(buildModel(state({ phase: "failed", error: "No space." }), tools(), 0).error).toBe("No space.");
    expect(buildModel(state({ phase: "cancelled", error: "x" }), tools(), 0).error).toBeNull();
  });

  it("lists validation problems once the run is over", () => {
    const validation = { ok: false, errors: [problem("teas", "teas.yaml")], warnings: ["note"], ran: true };
    expect(buildModel(state({ phase: "failed", validation }), tools(), 0).warnings).toEqual(["note"]);
    expect(buildModel(state({ phase: "failed", validation }), tools(), 0).problems).toHaveLength(1);
    expect(buildModel(state({ phase: "validating", validation }), tools(), 0).problems).toEqual([]);
  });

  it("groups problems by item and points each at its editor", () => {
    const groups = problemGroups([
      problem("pet:sprout", "pet.yaml"), problem("teas", "teas.yaml"), problem("pet:sprout", "sheet.png"),
      problem("theme:sprout", "theme.yaml"), problem("title", "title-sequence.yaml"), problem(null, "config.yaml"),
    ]);
    expect(groups.map((g) => [g.title, g.section, g.recordId])).toEqual([
      ["Pet: sprout", "pets", "sprout"], ["Teas", "teas", null], ["Theme: sprout", "themes", "sprout"],
      ["Title cards", null, null], ["Other", null, null],
    ]);
    expect(groups[0]?.lines).toEqual(["pet.yaml: wrong", "sheet.png: wrong"]);
  });

  it("formats elapsed time", () => {
    expect([elapsedText(-5), elapsedText(5000), elapsedText(754_000), elapsedText(3_723_000)]).toEqual(["0:00", "0:05", "12:34", "1:02:03"]);
  });
});

describe("build log", () => {
  it("keeps the last lines", () => {
    const many = Array.from({ length: LOG_LIMIT }, (_, i) => String(i));
    const out = appendLines(many, ["new"]);
    expect(out).toHaveLength(LOG_LIMIT);
    expect([out[0], out.at(-1)]).toEqual(["1", "new"]);
  });

  it("follows only when the view is at the end", () => {
    expect(isAtBottom({ scrollTop: 90, clientHeight: 100, scrollHeight: 200 })).toBe(true);
    expect(isAtBottom({ scrollTop: 0, clientHeight: 100, scrollHeight: 200 })).toBe(false);
  });
});
