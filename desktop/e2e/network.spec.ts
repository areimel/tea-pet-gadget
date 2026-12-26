import { expect, invokeIn, test } from "./app";
import { expectSaved, sectionLink } from "./studio";

// Real downloads into the temporary profile: the official release (under 2 MB) and the small tool level
// (about 120 MB). Run with APP_E2E_NETWORK=1; skipped otherwise, so CI needs no network.
test.skip(process.env.APP_E2E_NETWORK !== "1", "set APP_E2E_NETWORK=1 to download for real");
test.setTimeout(300_000);

test("downloads and verifies the official release", async ({ launch }) => {
  const { page } = await launch(sectionLink("device"));
  await page.getByRole("button", { name: "Check for the latest" }).click();
  await expect(page.getByText("Details")).toBeVisible({ timeout: 60_000 });
  const set = await invokeIn<{ parts: { name: string }[] }>(page, "flash:image-set", "stock");
  expect(set.parts.map((p) => p.name)).toEqual(["bootloader.bin", "partitions.bin", "boot_app0.bin", "firmware.bin"]);
});

test("sets up checking, then shows the validator's message beside the field", async ({ launch }) => {
  const { page } = await launch(sectionLink("build"));
  await page.getByRole("button", { name: "Set up checking" }).click();
  await expect(page.getByText("Checking is set up")).toBeVisible({ timeout: 240_000 });

  await page.getByRole("button", { name: /^Go to home/i }).click();
  await page.locator(".sheet-row").filter({ hasText: "Teas" }).click();
  const name = page.getByRole("textbox", { name: "Name" });
  const save = page.getByRole("button", { name: "Save" });
  await name.fill("Much too long a tea name");
  await name.press("Tab");
  await save.click();
  await expect(page.locator(".teas-detail .field-error")).toContainText("characters", { timeout: 60_000 });
  await name.fill("Green");
  await name.press("Tab");
  await save.click();
  await expect(page.locator(".editor-check")).toContainText("No problems found", { timeout: 60_000 });
  await expect(page.locator(".field-error")).toHaveCount(0);
  await expectSaved(page);
});
