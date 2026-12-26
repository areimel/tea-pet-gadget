import { expect, invokeIn, test } from "./app";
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
