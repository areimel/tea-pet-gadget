// Home in the running app: the virtual gadget, the quick tea editor and the list of changes. "Build and install"
// is never pressed: it asks for a serial port.
import { expect, invokeIn, sidebarLink, test } from "./app";
import { hasUserFile, userText, watchErrors } from "./studio";

test("opens on Home, and the virtual gadget answers its keys and moments", async ({ launch }) => {
  const { page } = await launch();
  const errors = watchErrors(page);
  await expect(sidebarLink(page, "Home")).toHaveAttribute("aria-current", "page");
  const gadget = page.getByRole("region", { name: "Virtual gadget" });
  const headline = gadget.getByRole("heading", { level: 1 });
  await expect(headline).toContainText("is ready when you are");
  await expect(gadget.getByRole("img", { name: /^Gadget screen/ })).toBeInViewport();

  await gadget.getByRole("button", { name: /^Button A:/ }).click();
  await expect(headline).toContainText("is watching your Green");

  const moments = gadget.getByRole("group", { name: "Show a moment" });
  await moments.getByRole("button", { name: "Tea is ready" }).click();
  await expect(headline).toHaveText("Your Green is ready");
  await expect(moments.getByRole("button", { name: "Tea is ready" })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("a changed water temperature is listed, badged and saved, and Undo takes it back", async ({ launch, profile }) => {
  const { page } = await launch();
  const errors = watchErrors(page);
  const teas = page.getByRole("region", { name: "Teas", exact: true });
  const water = teas.getByRole("textbox", { name: "Water" });
  const row = page.getByRole("button", { name: /^Undo Green/ });
  await expect(water).toHaveValue("80");
  await expect(row).toHaveCount(0);

  await teas.getByRole("button", { name: "5 degrees hotter" }).click();
  await teas.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Not on your gadget yet" }).getByRole("listitem")).toHaveCount(1);
  await expect(sidebarLink(page, "Teas")).toContainText("1 edited");
  await expect(teas.getByRole("status")).toHaveText("Saved on this computer");
  await expect.poll(() => hasUserFile(profile, "teas.yaml") && userText(profile, "teas.yaml")).toContain("name: Green\n    temp_c: 85");

  await row.click();
  await expect(row).toHaveCount(0);
  await expect(water).toHaveValue("80");
  await expect(sidebarLink(page, "Teas")).not.toContainText("edited");
  await expect.poll(() => userText(profile, "teas.yaml")).toContain("name: Green\n    temp_c: 80");
  await expect(teas.getByRole("status")).toHaveText("Saved on this computer");
  expect(errors).toEqual([]);
});

test("a closed sidebar stays closed after a restart", async ({ launch, relaunch }) => {
  let { page } = await launch();
  await page.getByRole("button", { name: "Show or hide the sidebar" }).click();
  await expect.poll(() => invokeIn(page, "settings:get")).toMatchObject({ sidebarOpen: false });

  ({ page } = await relaunch());
  await expect(page.getByRole("button", { name: "Show or hide the sidebar" })).toHaveAttribute("aria-expanded", "false");
});

// Playwright's keys do not reach Electron's menu accelerators (see frame.spec.ts): the menu's F1 item is clicked.
test("the F1 menu item opens Help", async ({ launch }) => {
  const { app, page } = await launch();
  await expect(sidebarLink(page, "Home")).toHaveAttribute("aria-current", "page");
  await expect.poll(() => app.evaluate(({ Menu }) => {
    const all = (items: Electron.MenuItem[]): Electron.MenuItem[] => items.flatMap((i) => [i, ...all(i.submenu?.items ?? [])]);
    const help = all(Menu.getApplicationMenu()?.items ?? []).find((i) => i.accelerator === "F1");
    help?.click();
    return help?.label ?? null;
  })).toBe("Help");
  await expect(sidebarLink(page, "Help")).toHaveAttribute("aria-current", "page");
});
