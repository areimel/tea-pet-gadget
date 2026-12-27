import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  YamlEditError,
  formatKeyPath,
  getIn,
  insertKey,
  parse,
  parseKeyPath,
  setIn,
} from "../../shared/yaml";
import { repoDir } from "../../scripts/lib/repoPaths.mjs";
import { changedLines, read } from "./helpers";

const AWKWARD = [
  "No", "no", "on", "OFF", "yes", "True", "~", "null", "NULL", "", " lead", "trail ", "1e3", "1.5",
  "0x10", "0b1", "017", "08", "12:30", "1_000", ".inf", ".nan", "2026-01-01", "a # b", "#x", "key: v",
  "end:", "- x", "[a]", "{a}", "*ref", "&a", "!t", "%x", "@x", "`x", "|", ">", "'q'", '"q"', "a,b",
  "why?", "a:b", "---", "...", "=", "<<", "y", "n", "tab\there", "two\nlines", "back\\slash",
  "nel\u0085x", "é ü 🍵", "+ DEVELOPMENT AGENCY", "-5", "+.5",
];

const BASE = "plain: word  # keep\nflow: [a, b]\nmap: { k: v, n: 1 }\n";
const TARGETS = [["plain"], ["flow", 0], ["map", "k"]];

describe("parse", () => {
  it("reads YAML 1.1 scalars the way PyYAML does", () => {
    const out = parse("[No, on, yes, ~, y, n, 1e3, 1.0e+3, 0x10, 017, 12:30, '12:30']");
    expect(out).toEqual({
      ok: true,
      value: [false, true, true, null, "y", "n", "1e3", 1000, 16, 15, 750, "12:30"],
    });
  });

  it("reports the line of a mistake", () => {
    expect(parse("a: 1\nb: [1,\n")).toMatchObject({ ok: false, line: 3 });
    expect(parse("a: 1\na: 2\n")).toMatchObject({ ok: false, line: 2 });
  });
});

describe("key paths", () => {
  it("uses the validators' notation", () => {
    for (const s of ["teas[2].name", "animations.idle.fps", "screens.timer.elements[3].pos", ""])
      expect(formatKeyPath(parseKeyPath(s))).toBe(s);
    expect(parseKeyPath("a[0][1].b")).toEqual(["a", 0, 1, "b"]);
    for (const bad of ["a..b", ".a", "a[x]", "a[1]b", "a.", "a["])
      expect(() => parseKeyPath(bad), bad).toThrow(YamlEditError);
  });
});

describe("scalar quoting", () => {
  it.each(AWKWARD)("writes %j so it stays a string", (value) => {
    for (const path of TARGETS) {
      const out = setIn(BASE, path, value);
      expect(getIn(out, path)).toBe(value);
      expect(out).toContain("# keep");
      expect(out.split("\n")).toHaveLength(BASE.split("\n").length);
    }
  });

  it("writes numbers, booleans and null plain", () => {
    expect(setIn("a: x  # c\n", ["a"], 12)).toBe("a: 12  # c\n");
    expect(setIn("a: x\n", ["a"], true)).toBe("a: true\n");
    expect(setIn("a: x\n", ["a"], null)).toBe("a: null\n");
    expect(setIn("a: 2.0\n", ["a"], 3)).toBe("a: 3.0\n");
    for (const n of [1e21, 1e-7, -0.5, Infinity, -Infinity]) expect(getIn(setIn("a: 0\n", ["a"], n), ["a"])).toBe(n);
  });

  it("keeps the quote style already there", () => {
    expect(setIn('a: "#4a352a"\n', ["a"], "#ffffff")).toBe('a: "#ffffff"\n');
    expect(setIn("a: 'x'\n", ["a"], "it's")).toBe("a: 'it''s'\n");
  });

  it("fills an empty value without eating the comment", () => {
    expect(setIn("a:   # c\nb: 1\n", ["a"], 2)).toBe("a: 2   # c\nb: 1\n");
  });
});

describe("flow style", () => {
  const pet = read("pets/sprout/pet.yaml");

  it("changes one member of an aligned flow map in place", () => {
    const out = setIn(pet, ["animations", "idle", "fps"], 6);
    expect(out).toBe(pet.replace("frames: [5, 6], fps: 2,", "frames: [5, 6], fps: 6,"));
    expect(changedLines(pet, out)).toHaveLength(1);
  });

  it("replaces a flow sequence and a whole flow map keeping the spacing", () => {
    expect(setIn(pet, ["animations", "idle", "frames"], [1, 2, 3])).toContain(
      "idle:   { frames: [1, 2, 3], fps: 2, loop: true }\n",
    );
    expect(setIn(pet, ["animations", "blink"], { frames: [1], fps: 3 })).toContain(
      "blink:  { frames: [1], fps: 3 }\n",
    );
    expect(setIn(pet, ["states", "idle"], { animation: "watch", motion: "pace" })).toContain(
      "idle:         { animation: watch, motion: pace }\n",
    );
  });

  it("aligns a new key with its siblings", () => {
    const out = insertKey(pet, ["animations"], "nap", { frames: [65], fps: 1 }, { after: "idle" });
    expect(out).toContain("  nap:    { frames: [65], fps: 1 }\n");
    expect(out.replace("  nap:    { frames: [65], fps: 1 }\n", "")).toBe(pet);
    expect(insertKey(pet, ["states", "tea_ready"], "extra", 1)).toContain("motion: hop, extra: 1 }");
  });
});

const PYTHON = resolve(repoDir, ".venv/bin/python");
const hasPyYaml = existsSync(PYTHON) && spawnSync(PYTHON, ["-c", "import yaml"]).status === 0;

describe.skipIf(!hasPyYaml)("PyYAML reads back the same values", () => {
  const load = (text: string): unknown => {
    const script = "import sys,json,yaml; json.dump(yaml.safe_load(sys.stdin.buffer.read()), sys.stdout)";
    const run = spawnSync(PYTHON, ["-c", script], { input: text, encoding: "utf8" });
    expect(run.stderr).toBe("");
    return JSON.parse(run.stdout) as unknown;
  };

  it("for awkward strings in block and flow positions", () => {
    let block = "seq:\n  - x\n";
    let flow = "seq: [x]\n";
    for (const [i, value] of AWKWARD.entries()) {
      block = insertKey(block, [], `k${i}`, value);
      flow = setIn(flow, ["seq"], AWKWARD.slice(0, i + 1));
    }
    block = insertKey(block, [], "No", [1e21, 1e-7, 2.5, { on: "off" }]);
    for (const text of [block, flow]) {
      const ours = parse(text);
      expect(ours.ok && load(text)).toEqual(ours.ok && ours.value);
    }
  });

  it("for edited content files", () => {
    for (const [file, path, value] of [
      ["teas.yaml", ["teas", 0, "name"], "No"],
      ["pets/sprout/pet.yaml", ["states", "idle", "animation"], "12:30"],
      ["ui/themes/sprout/theme.yaml", ["screens", "menu", "elements", 0, "text"], "yes: #1"],
      ["ui/themes/sprout/font.yaml", ["rows", 3], "><.:,;'\"(!?)#"],
      ["title-sequence.yaml", ["cards", 0, "elements", 1, "text"], "off"],
    ] as const) {
      const out = setIn(read(file), [...path], value);
      const ours = parse(out);
      expect(ours.ok && load(out)).toEqual(ours.ok && ours.value);
    }
  });
});
