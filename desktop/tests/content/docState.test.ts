import { describe, expect, it } from "vitest";
import type { PickedPng } from "../../shared/ipc/content";
import { COALESCE_MS, isDirty, MAX_HISTORY, openState, reduce, type DocAction, type DocState } from "../../renderer/content/docState";

const image: PickedPng = { name: "x.png", data: new Uint8Array([1]), width: 1, height: 1 };
const loaded = (text = "a: 1\n") => run(openState("teas"), { type: "load", id: "teas", doc: { text, revision: "r1" } });
const run = (s: DocState, ...actions: DocAction[]) => actions.reduce(reduce, s);
const edit = (text: string, now = 0, mergeKey?: string): DocAction => ({ type: "edit", text, now, mergeKey });

describe("docState", () => {
  it("ignores edits before load and loads for another item", () => {
    expect(run(openState("teas"), edit("b")).text).toBe("");
    expect(run(openState("teas"), { type: "load", id: "title", doc: { text: "t", revision: "r" } }).loaded).toBe(false);
  });
  it("is dirty while the text differs or a picture waits", () => {
    const s = loaded();
    expect(isDirty(s)).toBe(false);
    expect(isDirty(run(s, edit("a: 2\n")))).toBe(true);
    expect(isDirty(run(s, edit("a: 2\n"), edit("a: 1\n")))).toBe(false);
    expect(isDirty(run(s, { type: "image", name: "x.png", image, now: 0 }))).toBe(true);
  });
  it("undoes and redoes text and pictures; a new edit drops redo", () => {
    let s = run(loaded(), edit("b"), { type: "image", name: "x.png", image, now: 1 });
    s = run(s, { type: "undo" });
    expect([s.text, s.images]).toEqual(["b", {}]);
    s = run(s, { type: "undo" }, { type: "undo" });
    expect(s.text).toBe("a: 1\n");
    expect(run(s, { type: "redo" }).text).toBe("b");
    expect(run(s, edit("c")).redo).toEqual([]);
  });
  it("folds quick edits of one key into one step", () => {
    const s = run(loaded(), edit("b", 0, "k"), edit("bc", 500, "k"), edit("bcd", 500 + COALESCE_MS, "k"), edit("e", 1600, "j"));
    expect(s.undo.map((u) => u.text)).toEqual(["a: 1\n", "bc", "bcd"]);
  });
  it("does not fold into a step left by undo", () => {
    const s = run(loaded(), edit("b", 0, "k"), { type: "undo" }, edit("c", 1, "k"));
    expect(s.undo).toHaveLength(1);
    expect(run(s, { type: "undo" }).text).toBe("a: 1\n");
  });
  it("caps the history", () => {
    let s = loaded();
    for (let i = 0; i < MAX_HISTORY + 20; i++) s = run(s, edit(`n${i}`, i));
    expect(s.undo).toHaveLength(MAX_HISTORY);
  });
  it("remembers which saved text the check was about", () => {
    let s = run(loaded(), edit("b"), { type: "checked" });
    expect(s.checkedText).toBe("a: 1\n");
    s = run(s, { type: "saved", id: "teas", doc: { text: "b", revision: "r2" }, sent: { text: "b", images: {} } });
    expect(s.checkedText).toBe("a: 1\n");
    expect(run(s, { type: "checked" }).checkedText).toBe("b");
    expect(run(s, { type: "load", id: "teas", doc: { text: "c", revision: "r3" } }).checkedText).toBe("c");
  });
  it("after a save keeps what was typed or picked meanwhile", () => {
    const start = run(loaded(), edit("b"), { type: "image", name: "x.png", image, now: 1 });
    const sent = { text: start.text, images: start.images };
    const saved: DocAction = { type: "saved", id: "teas", doc: { text: "b", revision: "r2" }, sent };
    const clean = run(start, saved);
    expect([isDirty(clean), clean.revision, clean.undo.length]).toEqual([false, "r2", 2]);
    const newer = { ...image };
    const busy = run(start, edit("c", 2), { type: "image", name: "y.png", image: newer, now: 3 }, saved);
    expect([busy.text, Object.keys(busy.images), busy.revision]).toEqual(["c", ["y.png"], "r2"]);
  });
});
