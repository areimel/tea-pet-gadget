// The app and `tea-pet` as two processes on one data folder.
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { expect, openApp, test } from "./app";
import { expectSaved, userText, watchErrors } from "./studio";

test.use({ seed: "light" });

const run = promisify(execFile);
const CLI = resolve(__dirname, "..", "dist-electron", "cli.js");

/** Runs the built command line on the app's data folder. */
async function teaPet(profile: string, ...args: string[]): Promise<void> {
  const { stdout } = await run("node", [CLI, ...args, "--json", "--data-dir", profile], { timeout: 30_000 });
  const last = stdout.trim().split("\n").at(-1) ?? "";
  expect(JSON.parse(last), last).toMatchObject({ ok: true });
}

test("the open app follows what the command line changes", async ({ launch, profile }) => {
  const { page } = await launch("tea-pet-studio://open/teas");
  const errors = watchErrors(page);
  const rows = page.locator(".teas-list .list-row-title");
  await expect(rows).toHaveCount(6);

  await teaPet(profile, "tea", "add", "--name", "From the command line", "--temp", "80", "--steeps", "30,45");
  await expect(rows).toHaveCount(7);
  await expect(rows.last()).toContainText("From the command line");

  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  await teaPet(profile, "settings", "set", "mode", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");

  // An unsaved edit, then the same file changed underneath it: saving must ask.
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Typed in the app");
  await name.press("Tab");
  await teaPet(profile, "tea", "add", "--name", "Added meanwhile", "--temp", "90", "--steeps", "20");
  await page.getByRole("button", { name: "Save" }).click();
  const changed = page.getByRole("dialog", { name: "This file changed elsewhere" });
  await changed.getByRole("button", { name: "Not now" }).click();
  const newer = page.getByRole("dialog", { name: "Load the newer file?" });
  expect(userText(profile, "teas.yaml")).toContain("Added meanwhile");
  expect(userText(profile, "teas.yaml")).not.toContain("Typed in the app");

  await newer.getByRole("button", { name: "Load newer file" }).click();
  await expectSaved(page);
  await expect(rows).toHaveCount(8);
  await openApp(page, "teas");
  await expect(rows.last()).toContainText("Added meanwhile");
  expect(errors).toEqual([]);
});
