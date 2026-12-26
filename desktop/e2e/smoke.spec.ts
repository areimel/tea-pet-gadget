import { DEMOS, expect, expectNoErrorSheet, openApp, test } from "./app";

// Smoke test: the real app starts on a seeded profile, shows the sheet index and opens a deep link.
test("home lists every app", async ({ launch }) => {
  const { page } = await launch();
  await expect(page.getByRole("list", { name: "Sheet index" })).toBeVisible();
  for (const name of DEMOS) await expect(page.locator(".sheet-name", { hasText: new RegExp(`^${name}$`) })).toBeVisible();
});

test("a deep link opens the styleguide", async ({ launch }) => {
  const { page } = await launch("tea-pet-studio://open/styleguide");
  await expect(page.locator(".app-root").first()).toBeVisible();
  await expectNoErrorSheet(page);
});

test("openApp goes from home to an app", async ({ launch }) => {
  const { page } = await launch();
  await openApp(page, "styleguide");
  await expect(page.locator(".app-root").first()).toBeVisible();
});
