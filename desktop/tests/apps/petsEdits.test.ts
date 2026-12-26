import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse, renameKey, YamlEditError } from "../../shared/yaml";
import {
  addAnimation, appendFrame, deleteAnimation, moveFrame, removeFrame, renameAnimation, setReactionAnimation,
  setReactionMotion,
} from "../../shared/edits/petsEdits";
import { readAnimations, readReaction } from "../../shared/edits/pets";
import { writeValue } from "../../shared/edits/values";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";

const sprout = readFileSync(resolve(firmwareDir, "pets/sprout/pet.yaml"), "utf8");
const ORDER = ["idle", "brewing", "almost_ready", "tea_ready", "session_done", "sleeping", "poked"];

const value = (text: string): unknown => {
  const doc = parse(text);
  if (!doc.ok) throw new Error(doc.message);
  return doc.value;
};
/** The lines only in one of the two texts: everything else is byte-identical and in order. */
function changed(before: string, after: string): { removed: string[]; added: string[] } {
  const a = before.split("\n");
  const b = after.split("\n");
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return { removed: a.slice(head, a.length - tail), added: b.slice(head, b.length - tail) };
}
const frames = (text: string, name: string) => readAnimations(value(text)).find((a) => a.name === name)?.frames;

describe("frame edits on Sprout", () => {
  it("appends, removes and moves, touching one line", () => {
    const appended = appendFrame(sprout, "idle", 7);
    expect(changed(sprout, appended)).toEqual({
      removed: ["  idle:   { frames: [5, 6], fps: 2, loop: true }"],
      added: ["  idle:   { frames: [5, 6, 7], fps: 2, loop: true }"],
    });
    expect(removeFrame(appended, "idle", 2)).toBe(sprout);
    expect(changed(sprout, moveFrame(sprout, "idle", 0, 1)).added).toEqual(["  idle:   { frames: [6, 5], fps: 2, loop: true }"]);
    expect(moveFrame(sprout, "idle", 0, -1)).toBe(sprout);
    expect(moveFrame(sprout, "idle", 1, 2)).toBe(sprout);
  });

  it("repeats frames and can empty and refill a list", () => {
    let text = appendFrame(sprout, "cheer", 30);
    expect(frames(text, "cheer")).toEqual([30, 31, 30]);
    for (let i = 0; i < 3; i++) text = removeFrame(text, "cheer", 0);
    expect(frames(text, "cheer")).toEqual([]);
    expect(frames(appendFrame(text, "cheer", 4), "cheer")).toEqual([4]);
  });
});

describe("loop", () => {
  // The Repeat switch is an optional field: off removes the key, on writes true.
  it("removes the key when off and writes true when on", () => {
    const path = ["animations", "idle", "loop"];
    const off = writeValue(sprout, path, "", true);
    expect(changed(sprout, off).added).toEqual(["  idle:   { frames: [5, 6], fps: 2 }"]);
    expect(writeValue(off, path, true, true)).toBe(sprout);
    expect(writeValue(sprout, ["animations", "blink", "loop"], "", true)).toBe(sprout);
  });
});

describe("animations", () => {
  it("adds one in the style of the others", () => {
    const out = addAnimation(sprout, "dance");
    expect(changed(sprout, out)).toEqual({ removed: [], added: ["  dance:  { frames: [], fps: 4 }"] });
    expect(changed(out, appendFrame(out, "dance", 1)).added).toEqual(["  dance:  { frames: [1], fps: 4 }"]);
    expect(() => addAnimation(sprout, "idle")).toThrow(YamlEditError);
  });

  it("renames in place, keeping comments and following the reactions", () => {
    const out = renameAnimation(sprout, "watch", "stare");
    expect(changed(sprout, out).added[0]).toMatch(/^ {2}stare: {2}\{ frames/);
    expect(out).toContain("# idle with a blink and an ear twitch");
    expect(out).toContain("  brewing:      { animation: stare }");
    expect(Object.keys((value(out) as { animations: object }).animations)).toEqual(
      ["idle", "blink", "twitch", "cheer", "heart", "alert", "sleep", "stare"]);
    expect(renameAnimation(out, "stare", "watch")).toBe(sprout);
    expect(() => renameAnimation(sprout, "watch", "idle")).toThrow(YamlEditError);
  });

  it("keeps a longer name valid and quotes one that needs it", () => {
    expect(renameAnimation(sprout, "idle", "waiting_quietly")).toContain("  waiting_quietly: { frames: [5, 6]");
    expect(Object.keys((value(renameKey(sprout, ["animations", "blink"], "true")) as { animations: object }).animations))
      .toContain("true");
  });

  it("deletes with the reactions that used it", () => {
    const out = deleteAnimation(sprout, "cheer");
    expect(changed(sprout, deleteAnimation(sprout, "blink"))).toEqual({
      removed: ["  blink:  { frames: [15, 16, 17, 18], fps: 8 }"], added: [],
    });
    expect(frames(out, "cheer")).toBeUndefined();
    expect(readReaction(value(out), "tea_ready")).toEqual({ animation: "", motion: "" });
    expect(out.split("\n")).toHaveLength(sprout.split("\n").length - 2);
  });
});

describe("reactions", () => {
  it("changes an animation and a movement on one line", () => {
    expect(changed(sprout, setReactionAnimation(sprout, "brewing", "idle", ORDER)).added)
      .toEqual(["  brewing:      { animation: idle }"]);
    const hop = setReactionMotion(sprout, "brewing", "hop");
    expect(changed(sprout, hop).added).toEqual(["  brewing:      { animation: watch, motion: hop }"]);
    expect(setReactionMotion(hop, "brewing", "none")).toBe(sprout);
    expect(setReactionMotion(sprout, "idle", "none")).toBe(sprout);
  });

  it("removes and re-adds an entry in the states' order", () => {
    const without = setReactionAnimation(sprout, "brewing", "", ORDER);
    expect(changed(sprout, without)).toEqual({ removed: ["  brewing:      { animation: watch }"], added: [] });
    expect(setReactionAnimation(without, "brewing", "watch", ORDER)).toBe(sprout);
    expect(setReactionAnimation(without, "brewing", "", ORDER)).toBe(without);
    expect(changed(sprout, setReactionAnimation(sprout, "poked", "blink", ORDER)).added)
      .toEqual(["  poked:        { animation: blink }"]);
  });

  it("makes the states block when the file has none", () => {
    const bare = sprout.slice(0, sprout.indexOf("# Optional. Maps"));
    const out = setReactionAnimation(bare, "tea_ready", "cheer", ORDER);
    expect(out.startsWith(bare)).toBe(true);
    expect(readReaction(value(out), "tea_ready").animation).toBe("cheer");
    const empty = `${bare}states:\n`;
    expect(readReaction(value(setReactionAnimation(empty, "idle", "idle", ORDER)), "idle").animation).toBe("idle");
  });
});
