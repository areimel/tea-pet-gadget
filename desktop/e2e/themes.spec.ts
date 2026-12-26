import { expect, test } from "./app";
import { changedLines, choice, expectSaved, sectionLink, stockFile, userText } from "./studio";

const THEME = "ui/themes/sprout/theme.yaml";

test("nudges an element, undoes it, changes a colour and saves only those lines", async ({ launch, profile }) => {
  const { page } = await launch(sectionLink("themes"));
  const save = page.getByRole("button", { name: "Save" });
  const position = page.locator(".themes-position");
  await page.locator(".themes-panel").getByRole("button", { name: /TEA PET/ }).click();
  await expect(position).toHaveText(/^Selected: /);
  const start = (await position.innerText()).trim();

  await page.locator(".themes-stage").focus();
  await page.keyboard.press("ArrowDown");
  await expect(position).not.toHaveText(start);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(position).toHaveText(start);
  await expect(save).toBeDisabled();

  await page.locator(".themes-stage").focus();
  await page.keyboard.press("ArrowDown");
  await choice(page, "Colours").click();
  const ink = page.getByRole("textbox", { name: "ink", exact: true });
  await ink.fill("#225533");
  await ink.press("Tab");
  await save.click();
  await expectSaved(page);

  await expect.poll(() => userText(profile, THEME)).toContain("#225533");
  const changed = changedLines(stockFile(THEME), userText(profile, THEME));
  expect(changed).toHaveLength(2);
  expect(changed[0]).toBe('ink: "#225533"');
  expect(changed[1]).toContain('text: "TEA PET"');
});
