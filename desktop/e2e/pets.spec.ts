import { expect, test } from "./app";
import { changedLines, choice, contentItems, expectSaved, sectionLink, stockFile, userText } from "./studio";

test("copies a pet, changes a reaction, draws it and puts it on the device", async ({ launch, profile }) => {
  const { page } = await launch(sectionLink("pets"));
  await page.getByRole("button", { name: "Duplicate" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").first().fill("mochi");
  await dialog.getByRole("button", { name: "Make the copy" }).click();
  await expect(page.locator(".item-picker")).toContainText("Made by you");

  await choice(page, "Reactions and preview").click();
  await page.getByRole("combobox", { name: /^Animation: While tea steeps/ }).click();
  await page.getByRole("menuitem", { name: "cheer" }).or(page.getByRole("option", { name: "cheer" }))
    .or(page.getByRole("menuitemradio", { name: "cheer" })).first().click();

  // Not blank: the picture holds many colours.
  await expect.poll(() => page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const data = canvas?.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
    const colours = new Set<string>();
    for (let i = 0; i < data.length; i += 4 * 97) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    return colours.size;
  })).toBeGreaterThan(5);

  await page.getByRole("button", { name: "Save" }).click();
  await expectSaved(page);
  const file = "pets/mochi/pet.yaml";
  await expect.poll(() => userText(profile, file)).toContain("animation: cheer }");
  const changed = changedLines(stockFile("pets/sprout/pet.yaml"), userText(profile, file));
  expect(changed).toHaveLength(2);   // the copy's name and the one reaction

  await page.getByRole("button", { name: "Use on device" }).click();
  await expect.poll(() => contentItems(page)).toContain("pet:mochi added *");
  expect(await contentItems(page)).toContain("pet:sprout stock");
});
