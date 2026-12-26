import { DEMOS, expect, expectNoErrorSheet, expectText, openApp, test } from "./app";

// Every screen opens on the real app without the shell's error sheet.
for (const name of DEMOS) {
  test(`${name} opens without an error sheet`, async ({ launch }) => {
    const { page } = await launch();
    await openApp(page, name.toLowerCase());
    await expect(page.locator(".app-root").first()).toBeVisible();
    await expectNoErrorSheet(page);
  });
}

test("Settings opens from a deep link", async ({ launch }) => {
  const { page } = await launch("tea-pet-studio://settings");
  await expectText(page, "Appearance", "Show data folder", "Reset all data");
  await expectNoErrorSheet(page);
});

test.describe("light mode seed", () => {
  test.use({ seed: "light" });

  test("the page follows the seeded mode", async ({ launch }) => {
    const { page } = await launch();
    await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
    await expectNoErrorSheet(page);
  });
});
