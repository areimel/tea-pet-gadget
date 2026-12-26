import { describe, expect, it, vi } from "vitest";
import { createQuitGate, settleWithin } from "../../../electron/features/engine/lifecycle";

describe("quitting", () => {
  it("waits for every task, and gives up after the timeout", async () => {
    const done: string[] = [];
    expect(await settleWithin([async () => { done.push("a"); }, async () => { throw new Error("x"); }], 1000)).toBe(true);
    expect(done).toEqual(["a"]);
    expect(await settleWithin([() => new Promise(() => {})], 5)).toBe(false);
  });

  it("holds the quit back once, then lets the second one through", async () => {
    let finish: () => void = () => {};
    const windDown = vi.fn(() => new Promise<void>((r) => { finish = r; }));
    const quit = vi.fn();
    const gate = createQuitGate(windDown, quit);
    const e = { preventDefault: vi.fn() };
    expect(gate(e)).toBe(false);
    expect(gate(e)).toBe(false);
    expect(e.preventDefault).toHaveBeenCalledTimes(2);
    expect(quit).not.toHaveBeenCalled();
    finish();
    await new Promise((r) => setTimeout(r, 0));
    expect(quit).toHaveBeenCalledTimes(1);
    expect(windDown).toHaveBeenCalledTimes(1);
    expect(gate(e)).toBe(true);
    expect(e.preventDefault).toHaveBeenCalledTimes(2);
  });
});
