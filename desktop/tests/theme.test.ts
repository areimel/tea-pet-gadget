import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { WINDOW_BG } from "../shared/theme";
import { contrastRatio } from "../renderer/theme/color";
import { COLOR_TOKENS, FONT_TOKENS, SEMANTIC_COLOR_TOKENS, SIZE_TOKENS, TEXT_SIZES } from "../renderer/theme/tokenList";
import { cn } from "../renderer/utils/cn";

const css = readFileSync(resolve(__dirname, "../renderer/theme/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The names declared as `--<namespace>-<name>:`, without the clearing `--x-*` lines and line heights. */
const declared = (namespace: string): string[] =>
  [...css.matchAll(new RegExp(`(?:^|[{;\\s])--${namespace}-([a-z0-9-]+)\\s*:`, "g"))]
    .map((m) => m[1]).filter((n) => !n.endsWith("--line-height"));

describe("token list", () => {
  it.each([
    ["color", [...COLOR_TOKENS, ...SEMANTIC_COLOR_TOKENS]],
    ["text", [...TEXT_SIZES]],
    ["font", [...FONT_TOKENS]],
    ["spacing", [...SIZE_TOKENS]],
  ])("matches the --%s-* properties in tokens.css", (namespace, listed) => {
    expect(declared(namespace as string).sort()).toEqual([...(listed as string[])].sort());
  });
});

const value = (name: string): string => {
  const v = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})\\s*;`).exec(css)?.[1];
  if (!v) throw new Error(`no colour ${name}`);
  return v;
};

// Text on background, as the design uses them. muted is not on meadow (4.23:1): muted-strong is used there.
const TEXT_PAIRS: Record<string, string[]> = {
  bark: ["meadow", "band", "cream", "sand", "tile-hover", "paper", "amber-selected"],
  ink: ["amber", "amber-light", "amber-selected", "band", "cream"],
  muted: ["cream", "paper", "tile-hover"],
  "muted-strong": ["meadow", "cream", "paper", "tile-hover", "amber-selected"],
  cream: ["bark", "dusk", "dusk-side", "dusk-field", "dusk-hover"],
  "dusk-text": ["dusk", "dusk-side", "dusk-field", "dusk-hover"],
  "focus-dusk": ["dusk-hover"],
  paper: ["danger"],
  danger: ["cream", "paper"],
  success: ["cream", "paper"],
};

// Focus rings and status lights need 3:1 against what is behind them.
const EDGE_PAIRS: Record<string, string[]> = {
  focus: ["meadow", "cream", "paper", "sand"],
  "focus-dusk": ["dusk", "dusk-side", "dusk-field"],
  online: ["dusk"],
};

const pairs = (table: Record<string, string[]>) => Object.entries(table).flatMap(([fg, bgs]) => bgs.map((bg) => [fg, bg]));

describe("contrast", () => {
  it.each(pairs(TEXT_PAIRS))("%s text on %s is at least 4.5:1", (fg, bg) => {
    expect(contrastRatio(value(fg), value(bg))).toBeGreaterThanOrEqual(4.5);
  });
  it.each(pairs(EDGE_PAIRS))("%s against %s is at least 3:1", (fg, bg) => {
    expect(contrastRatio(value(fg), value(bg))).toBeGreaterThanOrEqual(3);
  });
});

describe("page colour", () => {
  it("is the window's background", () => {
    expect(WINDOW_BG).toBe(value("meadow"));
  });
});

describe("cn", () => {
  it("keeps a text size and a text colour together", () => {
    expect(cn("text-md", "text-bark")).toBe("text-md text-bark");
    expect(cn("text-bark", "text-2xl")).toBe("text-bark text-2xl");
  });
  it("lets the later class of one kind win", () => {
    expect(cn("text-sm", "text-md")).toBe("text-md");
    expect(cn("bg-cream", false, "bg-amber-selected")).toBe("bg-amber-selected");
    expect(cn("h-control-sm", "h-control-lg")).toBe("h-control-lg");
    expect(cn("px-border", "px-card")).toBe("px-card");
    expect(cn("px-4", "px-button")).toBe("px-4 px-button");
  });
});
