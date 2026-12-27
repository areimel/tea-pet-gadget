import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { artFiles, buildSpec } from "../src/lib/screen";
import { readSheetSize, SITE_PET } from "../src/lib/device";
import { artPaths, readSceneSource, readScreen } from "../src/lib/theme";

const { theme, fonts, pet } = readSceneSource();

test("artFiles reads the file names from the YAML", () => {
  assert.deepEqual(artFiles(theme, fonts.font, fonts.noticeFont, pet), {
    font: "font.png",
    noticeFont: "font_small.png",
    themeSprites: { button: "button.png", button_focus: "button_focus.png" },
    petSheet: "sprites.png",
    background: "background.png",
  });
});

test("artFiles gives null for what a malformed document lacks", () => {
  assert.deepEqual(artFiles({ sprites: { a: {} } }, undefined, undefined, 3), {
    font: null,
    noticeFont: null,
    themeSprites: {},
    petSheet: null,
    background: null,
  });
});

test("buildSpec throws on an unknown screen", () => {
  const sheet = readSheetSize(SITE_PET, pet);
  assert.throws(() => buildSpec({ theme, fonts, pet, sheet, screen: "nope" }), /theme\.yaml: no screen nope/);
});

test("the site's screen keeps the pet's motions and the theme's sprites", () => {
  const spec = readScreen("steeping");
  assert.ok(spec.pet.motions && Object.keys(spec.pet.motions).length > 0);
  assert.deepEqual(Object.keys(spec.sprites ?? {}), ["button", "button_focus"]);
});

test("artPaths names files that exist", () => {
  for (const path of Object.values(artPaths())) assert.ok(existsSync(path), path);
});
