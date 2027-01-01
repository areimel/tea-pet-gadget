import { DEMOS, expect, expectNoErrorSheet, openApp, sidebarLink, test } from "./app";

// Smoke test: the real app starts on a seeded profile, shows Home beside the sidebar and opens a deep link.
test("the sidebar lists every section, with Home open", async ({ launch }) => {
  const { page } = await launch();
  await expect(sidebarLink(page, "Home")).toHaveAttribute("aria-current", "page");
  for (const name of [...DEMOS, "Help", "Settings"]) await expect(sidebarLink(page, name)).toBeVisible();
});

test("Help opens from the sidebar", async ({ launch }) => {
  const { page } = await launch();
  await sidebarLink(page, "Help").click();
  await expect(sidebarLink(page, "Help")).toHaveAttribute("aria-current", "page");
  await expectNoErrorSheet(page);
});

test("a deep link opens the styleguide", async ({ launch }) => {
  const { page } = await launch("tea-pet-studio://open/styleguide");
  await expect(page.locator(".app-root").first()).toBeVisible();
  await expectNoErrorSheet(page);
});

test("openApp goes from home to a section", async ({ launch }) => {
  const { page } = await launch();
  await openApp(page, "styleguide");
  await expect(page.locator(".app-root").first()).toBeVisible();
});
