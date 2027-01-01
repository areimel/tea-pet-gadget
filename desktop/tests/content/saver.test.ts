import { describe, expect, it } from "vitest";
import { createSaver } from "../../renderer/content/saver";

/** A file and a screen; each write waits until the test lets it end. */
function setup() {
  const doc = { text: "a", saved: "a" };
  const writes: { text: string; end(ok: boolean): void }[] = [];
  const saver = createSaver({
    dirty: () => doc.text !== doc.saved,
    write: () => new Promise((done) => {
      const text = doc.text;
      writes.push({ text, end: (ok) => { if (ok) doc.saved = text; done(ok); } });
    }),
  });
  return { doc, writes, saver };
}
const tick = () => new Promise((done) => setTimeout(done, 0));

describe("saver", () => {
  it("has nothing to do for a clean document", async () => {
    const t = setup();
    expect(await t.saver.flush()).toBe(true);
    expect(t.writes).toHaveLength(0);
  });

  it("waits for the write under way, then writes what changed meanwhile", async () => {
    const t = setup();
    t.doc.text = "b";
    void t.saver.save();
    void t.saver.save();
    t.doc.text = "c";
    let answer: boolean | undefined;
    void t.saver.flush().then((ok) => { answer = ok; });
    await tick();
    expect(t.writes.map((w) => w.text)).toEqual(["b"]);
    t.writes[0]!.end(true);
    await tick();
    expect(answer).toBeUndefined();
    expect(t.writes.map((w) => w.text)).toEqual(["b", "c"]);
    t.writes[1]!.end(true);
    await tick();
    expect(answer).toBe(true);
    expect(t.saver.busy()).toBe(false);
  });

  it("says no when a write fails, the one under way included", async () => {
    const t = setup();
    t.doc.text = "b";
    void t.saver.save();
    const flushed = t.saver.flush();
    t.writes[0]!.end(false);
    expect(await flushed).toBe(false);
    expect(t.writes).toHaveLength(1);
  });
});
