import { expect, invokeIn, test } from "./app";

// What the owner changes survives a relaunch.
test("settings survive a relaunch", async ({ launch, relaunch }) => {
  let { page } = await launch();

  // A setting, through the same IPC the Settings sheet uses.
  await invokeIn(page, "settings:set", { notifications: false, sidebarOpen: false });

  ({ page } = await relaunch());
  expect(await invokeIn<{ notifications: boolean; sidebarOpen: boolean }>(page, "settings:get")).toMatchObject({ notifications: false, sidebarOpen: false });
  await expect(page.getByRole("button", { name: "Show or hide the sidebar" })).toHaveAttribute("aria-expanded", "false");
});
