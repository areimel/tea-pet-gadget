// The website's copy of the command reference must match the command declarations.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import pkg from "../package.json";
import { buildGuide, type Guide, renderGuideMarkdown } from "../cli/guide";
// @ts-expect-error a plain script without type declarations
import * as script from "../scripts/cli-docs.mjs";

const docs = script as {
  REFERENCE_PATH: string;
  LLMS_PATH: string;
  renderReference(guide: Guide): string;
  renderLlms(guide: Guide, markdown: string): string;
};

const STALE = "out of date: run 'pnpm docs:cli' in desktop/ and commit the result";

describe("the website's command reference", () => {
  const built = buildGuide({ version: pkg.version });

  it("cli-reference.json is what the declarations say", async () => {
    expect(readFileSync(docs.REFERENCE_PATH, "utf8"), STALE).toBe(docs.renderReference(await built));
  });

  it("llms.txt is what the declarations say and names every command", async () => {
    const guide = await built;
    const text = readFileSync(docs.LLMS_PATH, "utf8");
    expect(text, STALE).toBe(docs.renderLlms(guide, renderGuideMarkdown(guide)));
    for (const command of guide.groups.flatMap((g) => g.commands)) {
      expect(text).toContain(`#### ${guide.product.command} ${command.name}\n`);
    }
  });

  it("holds no path from the machine that made it", () => {
    expect(readFileSync(docs.REFERENCE_PATH, "utf8")).not.toMatch(/\/home\/|\/Users\/|\/tmp\//);
  });
});
