import { statSync } from "node:fs";
import { join } from "node:path";
import { expect, invokeIn, test } from "./app";
import { contentItems, hasUserFile } from "./studio";

// The native file and message dialogs are replaced in main: nothing is shown and no file outside the profile is used.
test("exports the user's content and imports it again", async ({ launch, profile }) => {
  const { app, page } = await launch();
  const zip = join(profile, "pack.zip");
  await app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: path });
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
    dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false });
  }, zip);
  await invokeIn(page, "content:duplicate", "pet:sprout", "mochi");

  expect(await invokeIn(page, "content:export")).toEqual({ saved: true });
  expect(statSync(zip).size).toBeGreaterThan(0);

  await invokeIn(page, "content:reset", "pet:mochi");
  expect(hasUserFile(profile, "pets/mochi/pet.yaml")).toBe(false);
  expect(await invokeIn(page, "content:import")).toMatchObject({ imported: true, items: ["pet:mochi"] });
  expect(await contentItems(page)).toContain("pet:mochi added");
  expect(hasUserFile(profile, "pets/mochi/pet.yaml")).toBe(true);
});
