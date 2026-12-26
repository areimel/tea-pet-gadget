import { describe, expect, it } from "vitest";
import {
  checkTree, contentIdOfFile, createValidator, parseCheckOutput, TIMEOUT_MESSAGE, UNREADABLE_MESSAGE, type CheckDeps,
} from "../../../electron/features/engine/validateCore";
import type { RunOptions } from "../../../electron/features/engine/process";
import type { ValidationResult } from "../../../shared/ipc/content";
import { isSuperseded } from "../../../shared/superseded";

const json = (errors: unknown[], extra: object = {}) => JSON.stringify({ ok: errors.length === 0, errors, warnings: [], ...extra });
const bad = { file: "teas.yaml", keyPath: "teas[0].name", message: "too long" };

function deps(run: (o: RunOptions) => Promise<number | null>, extra: Partial<CheckDeps> = {}): CheckDeps & { logged: string[] } {
  const logged: string[] = [];
  return { python: "py", env: {}, log: (m) => logged.push(m), logged, run: async (o) => ({ code: await run(o), signal: null }), ...extra };
}
const prints = (text: string, code: number) => async (o: RunOptions) => { o.onLine?.("noise", "stderr"); o.onLine?.(text, "stdout"); return code; };

describe("content id of a checker file", () => {
  it.each([
    ["teas.yaml", "teas"], ["title-sequence.yaml", "title"], ["pets/sprout/pet.yaml", "pet:sprout"], ["pets/sprout", "pet:sprout"],
    ["ui/themes/sprout/font.yaml", "theme:sprout"], ["pets/Bad", null], ["pets", null], ["ui/themes", null], ["config.yaml", null], ["", null],
  ])("%s -> %s", (file, id) => expect(contentIdOfFile(file)).toBe(id));
});

describe("checker output", () => {
  it("adds content ids and drops unknown fields", () => {
    expect(parseCheckOutput(json([{ ...bad, extra: 1 }], { more: 2 }), 1)).toEqual({
      ok: false, ran: true, warnings: [], errors: [{ ...bad, contentId: "teas" }],
    });
    expect(parseCheckOutput(json([]), 0)).toMatchObject({ ok: true, errors: [] });
  });

  it.each([
    ["not json", 1], [json([bad]), 2], [json([bad]), 0], [json([]), 1], ["null", 0],
    [json([{ ...bad, message: 3 }]), 1], [json([], { warnings: [1] }), 0], [json([], { ok: "yes" }), 0],
  ])("rejects %s (exit %s)", (text, code) => expect(parseCheckOutput(text, code)).toBeNull());

  it("runs the tree's own checker on the tree", async () => {
    let seen: RunOptions | undefined;
    const result = await checkTree("/t", deps(async (o) => { seen = o; return prints(json([]), 0)(o); }));
    expect(result.ok).toBe(true);
    expect(seen?.args).toEqual(["/t/scripts/check_content.py", "--project", "/t"]);
  });

  it("turns an internal error, a start failure and a hang into one plain error", async () => {
    const d = deps(prints(json([{ file: "", keyPath: "", message: "internal error: TypeError" }]), 2));
    expect((await checkTree("/t", d)).errors).toEqual([{ file: "", contentId: null, keyPath: "", message: UNREADABLE_MESSAGE }]);
    expect(d.logged[0]).toContain("internal error");
    expect((await checkTree("/t", deps(async () => { throw new Error("ENOENT"); }))).errors[0]?.message).toBe(UNREADABLE_MESSAGE);
    const hung = deps((o) => new Promise((done) => o.signal?.addEventListener("abort", () => done(null))), { timeoutMs: 5 });
    expect((await checkTree("/t", hung)).errors[0]?.message).toBe(TIMEOUT_MESSAGE);
  });
});

const fine: ValidationResult = { ok: true, errors: [], warnings: [], ran: true };

describe("validator", () => {
  it("does not run without Python", async () => {
    const validator = createValidator({ python: async () => null, tree: async () => { throw new Error("no"); }, check: async () => fine });
    expect(await validator.validate()).toEqual({ ok: true, errors: [], warnings: [], ran: false });
  });

  it("runs one at a time and supersedes a queued request", async () => {
    const release: (() => void)[] = [];
    let trees = 0;
    const validator = createValidator({
      python: async () => "py", tree: async () => `t${++trees}`,
      check: () => new Promise((done) => release.push(() => done(fine))),
    });
    const tick = () => new Promise((done) => setTimeout(done, 0));
    const first = validator.validate();
    const second = validator.validate().catch((e: unknown) => e);
    const third = validator.validate();
    expect(isSuperseded(await second)).toBe(true);
    await tick();
    expect(trees).toBe(1);
    release[0]!();
    await first;
    await tick();
    release[1]!();
    expect(await third).toEqual(fine);
    expect(trees).toBe(2);
  });

  it("shutdown stops the running check and refuses more", async () => {
    let stopped = false;
    const validator = createValidator({
      python: async () => "py", tree: async () => "t",
      check: (_t, _p, signal) => new Promise((_done, fail) => signal.addEventListener("abort", () => { stopped = true; fail(new Error("stopped")); })),
    });
    const running = validator.validate().catch(() => "failed");
    await new Promise((done) => setTimeout(done, 0));
    await validator.shutdown();
    expect(stopped).toBe(true);
    expect(await running).toBe("failed");
    await expect(validator.validate()).rejects.toThrow();
  });
});
