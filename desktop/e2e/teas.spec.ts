import { expect, invokeIn, openApp, test } from "./app";
import { contentItems, expectSaved, hasUserFile, sectionLink, stockFile, userText } from "./studio";

const rows = ".teas-list .list-row-title";

test("adds a tea, keeps the file's comments, survives a relaunch and resets", async ({ launch, relaunch, profile }) => {
  let { page } = await launch(sectionLink("teas"));
  await expect(page.locator(rows)).toHaveText([/^Green/, /^White/, /^Oolong/, /^Black/, /^Sheng Puerh/, /^Shou Puerh/]);

  await page.getByRole("button", { name: "Add", exact: true }).click();
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Jasmine");
  await name.press("Tab");
  await page.getByRole("button", { name: "Save" }).click();
  await expectSaved(page);
  await expect.poll(() => hasUserFile(profile, "teas.yaml")).toBe(true);
  const saved = userText(profile, "teas.yaml");
  expect(saved.startsWith(stockFile("teas.yaml").trimEnd()), "the stock text is untouched").toBe(true);
  expect(saved).toContain("name: Jasmine");

  ({ page } = await relaunch(sectionLink("teas")));
  await expect(page.locator(rows)).toHaveCount(7);
  await expect(page.locator(rows).last()).toContainText("Jasmine");
  expect(await contentItems(page)).toContain("teas edited *");

  // The open editor follows a change made outside it.
  await invokeIn(page, "content:reset", "teas");
  await expect(page.locator(rows)).toHaveCount(6);
  expect(hasUserFile(profile, "teas.yaml")).toBe(false);
});

test("steps and types the water and steep times", async ({ launch, profile }) => {
  const { page } = await launch(sectionLink("teas"));
  await page.getByRole("button", { name: "5 degrees hotter" }).click();
  await expect(page.getByRole("textbox", { name: "Water temperature" })).toHaveValue("85");

  await page.getByRole("button", { name: "Steep 2, 0:20" }).click();
  const steep = page.getByRole("textbox", { name: "Steep 2" });
  await expect(steep).toHaveValue("0:20");
  await page.getByRole("button", { name: "5 seconds more" }).click();
  await expect(steep).toHaveValue("0:25");
  await steep.fill("1:05");
  await steep.press("Tab");
  await expect(page.getByRole("button", { name: "Steep 2, 1:05" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Add a steep" }).click();
  await expect(page.getByRole("textbox", { name: "Steep 7" })).toBeVisible();
  await page.getByRole("button", { name: "Remove this steep" }).click();
  await expect(page.getByRole("textbox", { name: "Steep 6" })).toBeVisible();

  await page.getByRole("button", { name: "Save" }).click();
  await expectSaved(page);
  expect(userText(profile, "teas.yaml")).toContain("temp_c: 85");
  expect(userText(profile, "teas.yaml")).toMatch(/15, 65, 25/);
});

test("closing with unsaved changes asks first", async ({ launch }) => {
  const { page } = await launch(sectionLink("teas"));
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Close with unsaved changes?" });
  await dialog.getByRole("button", { name: "Keep open" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();   // so that the fixture can close the window
  await expectSaved(page);
});

test("a save over a newer file asks which to keep", async ({ launch, profile }) => {
  const { page } = await launch(sectionLink("teas"));
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Sencha");
  await name.press("Tab");
  await page.evaluate(async () => {
    const app = (window as unknown as { app: { invoke(c: string, ...a: unknown[]): Promise<{ text: string; revision: string }> } }).app;
    const doc = await app.invoke("content:read", "teas");
    await app.invoke("content:write", "teas", doc.text.replace("White", "Silver"), doc.revision, []);
  });
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("dialog", { name: "This file changed elsewhere" }).getByRole("button", { name: "Save mine" }).click();
  await expect.poll(() => userText(profile, "teas.yaml")).toContain("name: Sencha");
  await expectSaved(page);
});

test("labels a changed list and puts the original back", async ({ launch, profile }) => {
  const { page } = await launch(sectionLink("teas"));
  const picker = page.locator(".item-picker");
  const reset = page.getByRole("button", { name: "Reset to original" });
  await expect(picker).toContainText("Original", { ignoreCase: true });
  await expect(reset).toBeDisabled();

  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Sencha");
  await name.press("Tab");
  await page.getByRole("button", { name: "Save" }).click();
  await expectSaved(page);
  await expect(picker).toContainText("Changed by you", { ignoreCase: true });

  await reset.click();
  await page.getByRole("dialog", { name: "Reset \"Teas\" to the original?" }).getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(rows).first()).toContainText("Green");
  await expect(picker).toContainText("Original", { ignoreCase: true });
  expect(hasUserFile(profile, "teas.yaml")).toBe(false);
});

// The checker needs the build tools, which no test installs: main's answer is replaced.
test("names another item's problem in one line and opens that item", async ({ launch }) => {
  const { app, page } = await launch(sectionLink("teas"));
  await invokeIn(page, "content:duplicate", "pet:sprout", "mochi");
  await app.evaluate(({ ipcMain }) => {
    const pet = { file: "pets/mochi/pet.yaml", contentId: "pet:mochi", keyPath: "sprite.scale", message: "is too big" };
    ipcMain.removeHandler("content:validate");
    ipcMain.handle("content:validate", () => ({ ok: false, ran: true, warnings: [], errors: [pet, { ...pet, keyPath: "name" }] }));
  });
  await openApp(page, "build");
  await openApp(page, "teas");
  const banner = page.getByRole("group", { name: "Problems" });
  await expect(banner.getByRole("listitem")).toHaveCount(1);
  await expect(banner).toContainText("There is also a problem in Pet: Mochi");
  await expect(banner).not.toContainText("sprite.scale");
  await banner.getByRole("button", { name: "Open Pets" }).click();
  await expect(page.locator(".item-picker")).toContainText("Mochi");
});
