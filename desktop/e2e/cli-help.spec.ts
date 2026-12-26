import { execSync } from "node:child_process";
import { expect, expectNoErrorSheet, test } from "./app";
import { watchErrors } from "./studio";

test("Settings says how to use the command line, and what it says works", async ({ launch, profile }) => {
  const { app, page } = await launch("tea-pet-studio://settings");
  const errors = watchErrors(page);
  const section = page.getByRole("region", { name: "Command line" });
  await expect(section).toBeVisible();

  const command = section.getByRole("textbox", { name: "Command", exact: true });
  await expect(command).toHaveValue(/^node .*dist-electron\/cli\.js'?$/);
  // The command shown is one that runs.
  const answer = execSync(`${await command.inputValue()} version --json --data-dir '${profile}'`, { encoding: "utf8" });
  expect(JSON.parse(answer)).toMatchObject({ ok: true });

  const settings = section.getByRole("textbox", { name: "Settings for your assistant" });
  const claudeCode = await settings.inputValue();
  expect(JSON.parse(claudeCode)).toMatchObject({ mcpServers: { "tea-pet": { type: "stdio" } } });
  await section.getByRole("radio", { name: "Other", exact: true }).click();
  await expect(settings).not.toHaveValue(claudeCode);
  // The temp profile is not the usual data folder, so the settings name it.
  expect((JSON.parse(await settings.inputValue()) as { args: string[] }).args).toEqual(expect.arrayContaining(["mcp", "--data-dir", profile]));

  await section.getByRole("button", { name: "Copy: Settings for your assistant" }).click();
  await expect(section.getByText("Copied")).toBeVisible();
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe(await settings.inputValue());

  await expect(section.locator(".cli-examples li")).toHaveCount(4);
  await expect(section.getByRole("button", { name: "Open the command line page" })).toBeVisible();
  await expectNoErrorSheet(page);
  expect(errors).toEqual([]);
});
