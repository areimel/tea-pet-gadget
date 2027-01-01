import { describe, expect, it } from "vitest";
import type { UpdateState } from "../../shared/ipc/update";
import { aboutProgress } from "../../renderer/settings/aboutModel";

const st = (p: Partial<UpdateState>): UpdateState => ({
  phase: "idle", currentVersion: "0.1.0", release: { version: "0.2.0", notes: "", publishedAt: 1, size: 100 },
  skipped: false, progress: null, error: null, checkedAt: null, method: "auto", methodReason: null, ...p,
});

describe("aboutProgress", () => {
  it("shows nothing when no step is running", () => {
    for (const phase of ["idle", "available", "ready", "installed"] as const) expect(aboutProgress(st({ phase }))).toBeNull();
    expect(aboutProgress(null)).toBeNull();
  });
  it("is unknown while checking, verifying and installing", () => {
    for (const phase of ["checking", "verifying", "installing"] as const) expect(aboutProgress(st({ phase }))?.value).toBeNull();
  });
  it("gives the download percentage when the size is known", () => {
    expect(aboutProgress(st({ phase: "downloading", progress: { received: 42, total: 100 } }))?.value).toBe(42);
    expect(aboutProgress(st({ phase: "downloading", progress: { received: 42, total: null } }))?.value).toBeNull();
  });
});
