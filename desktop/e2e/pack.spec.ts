import { statSync } from "node:fs";
import { join } from "node:path";
import { expect, expectText, invokeIn, test } from "./app";
import { contentItems, hasUserFile, sectionLink } from "./studio";
import type { ElectronApplication } from "@playwright/test";

/** The native file and message dialogs are replaced in main: nothing is shown and no file outside the profile is used. */
const stubDialogs = (app: ElectronApplication, zip: string): Promise<void> => app.evaluate(({ dialog }, path) => {
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: path });
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
  dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false });
}, zip);

test("saves the user's content to a file and loads it again from the Build section", async ({ launch, profile }) => {
  const { app, page } = await launch(sectionLink("build"));
  const zip = join(profile, "pack.zip");
  await stubDialogs(app, zip);
  await invokeIn(page, "content:duplicate", "pet:sprout", "mochi");

  await page.getByRole("button", { name: "Save my content to a file…" }).click();
  const notice = page.getByRole("dialog", { name: "Save your content to a file?" });
  await expect(notice).toContainText("non-commercial");
  await notice.getByRole("button", { name: "Choose where to save" }).click();
  await expectText(page, "Your content was saved to the file.");
  expect(statSync(zip).size).toBeGreaterThan(0);

  await invokeIn(page, "content:reset", "pet:mochi");
  expect(hasUserFile(profile, "pets/mochi/pet.yaml")).toBe(false);
  await page.getByRole("button", { name: "Load content from a file…" }).click();
  await expectText(page, "Loaded Pet: Mochi.");
  expect(await contentItems(page)).toContain("pet:mochi added");
  expect(hasUserFile(profile, "pets/mochi/pet.yaml")).toBe(true);

  const menu = await app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu()?.items.flatMap((i) => i.submenu?.items.map((s) => s.label) ?? []) ?? []);
  expect(menu).toEqual(expect.arrayContaining(["Save my content to a file", "Load content from a file"]));
});

// So nothing can be unsaved while content is loaded: the Build section is only reached by giving the changes up.
test("an editor with unsaved changes asks before its sheet can be left", async ({ launch }) => {
  const { page } = await launch(sectionLink("teas"));
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: /^Go to home/i }).click();   // the only way from a sheet to another
  const dialog = page.getByRole("dialog", { name: "Leave this sheet?" });
  await expect(dialog).toContainText("unsaved changes");
  await dialog.getByRole("button", { name: "Stay here" }).click();
  await page.getByRole("button", { name: "Undo" }).click();   // so that the fixture can close the window
});
