import { brand } from "@tea-pet/brand";
import { describe, expect, it } from "vitest";
import { BASE_APPS } from "../renderer/apps/registry";
import { LINKS, SECTION_HELP } from "../renderer/help/helpContent";
import { home } from "../renderer/home/homeDefinition";

describe("help content", () => {
  it("describes Home and every section, by the names the sidebar uses", () => {
    const expected = [home, ...BASE_APPS].map(({ id, name }) => ({ id, name }));
    expect(SECTION_HELP.map(({ id, name }) => ({ id, name }))).toEqual(expected);
  });

  it("links only to places brand names", () => {
    for (const { key } of LINKS) expect(Object.keys(brand.links)).toContain(key);
  });
});
