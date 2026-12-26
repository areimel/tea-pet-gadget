import { expect, invokeIn, test, type Backend } from "./app";

// What the owner changes survives a relaunch, on both storage backends.
for (const backend of ["json", "sqlite"] as Backend[]) {
  test.describe(`${backend} backend`, () => {
    test.use({ backend });

    test("settings survive a relaunch", async ({ launch, relaunch }) => {
      let { page } = await launch();

      // A setting, through the same IPC the Settings sheet uses.
      await invokeIn(page, "settings:set", { mode: "light", accent: "#aa3300" });
      await expect(page.locator("html")).toHaveAttribute("data-mode", "light");

      ({ page } = await relaunch());
      await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
      expect(await invokeIn<{ mode: string; accent: string }>(page, "settings:get")).toMatchObject({ mode: "light", accent: "#aa3300" });
    });
  });
}
