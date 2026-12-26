import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, expectNoErrorSheet, expectText, invokeIn, openApp, test } from "./app";
import { contentItems, sectionLink, watchErrors } from "./studio";

// The app's own sections on the real main process. No network, no installed tools, no device.
const NEEDS_TOOLS = "Checking needs the build tools";

test("every section opens by id without page errors", async ({ launch }) => {
  const { page } = await launch();
  const errors = watchErrors(page);
  for (const [id, words] of [
    ["device", "Plug in your"], ["teas", "Steep times, in seconds"], ["pets", "Sprite sheet"],
    ["themes", "Start menu"], ["build", "Build tools"],
  ] as const) {
    await openApp(page, id);
    await expectText(page, words);
    await expectNoErrorSheet(page);
  }
  expect(errors).toEqual([]);
});

test("a fresh profile lists the stock content", async ({ launch }) => {
  const { page } = await launch();
  expect(await contentItems(page)).toEqual(["pet:sprout stock *", "teas stock *", "theme:sprout stock *", "title stock *"]);
});

for (const id of ["teas", "pets", "themes"]) {
  test(`without tools, ${id} says what checking needs instead of failing`, async ({ launch }) => {
    const { page } = await launch(sectionLink(id));
    await expect(page.locator(".editor-check")).toContainText(NEEDS_TOOLS);
    await expect(page.locator(".field-error")).toHaveCount(0);
    expect(await invokeIn(page, "content:validate")).toMatchObject({ ok: true, ran: false, errors: [] });
  });
}

test("Build offers both levels of setup and cannot build yet", async ({ launch }) => {
  const { page } = await launch(sectionLink("build"));
  await expectText(page, "Nothing is set up yet", "Not ready to build yet", "Building needs the build tools.");
  await expect(page.getByRole("button", { name: "Set up checking" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Build", exact: true })).toBeDisabled();
});

test("Device starts with no firmware downloaded and nothing to install", async ({ launch }) => {
  const { page } = await launch(sectionLink("device"));
  await expectText(page, "The official release has not been downloaded yet");
  await expect(page.getByRole("button", { name: "Check for the latest" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Install", exact: true })).toBeDisabled();   // never pressed by a test
});

test("the flasher's stub chunks load under the Content-Security-Policy", async ({ launch }) => {
  const { page } = await launch(sectionLink("device"));
  const chunks = readdirSync(resolve(__dirname, "..", "dist-renderer", "assets")).filter((f) => /^esp(32|8266).*\.js$/.test(f));
  expect(chunks.length).toBeGreaterThan(0);
  const refused = await page.evaluate(async (names) => {
    const bad: string[] = [];
    for (const name of names) await import(new URL(`assets/${name}`, location.href).href).catch((e) => bad.push(`${name}: ${e}`));
    return bad;
  }, chunks);
  expect(refused).toEqual([]);
});
