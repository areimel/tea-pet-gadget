// Helpers for the specs that use the app's own sections.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Page } from "@playwright/test";
import { expect, invokeIn } from "./app";

/** The firmware source the app under test reads its stock content from. */
export const stockFile = (path: string): string => readFileSync(resolve(__dirname, "..", "resources", "source", path), "utf8");

export const userFile = (profile: string, path: string): string => join(profile, "content", path);
export const userText = (profile: string, path: string): string => readFileSync(userFile(profile, path), "utf8");
export const hasUserFile = (profile: string, path: string): boolean => existsSync(userFile(profile, path));

export const sectionLink = (id: string): string => `tea-pet-studio://open/${id}`;

/** The lines of `after` that differ from `before` in the same place (both must have as many lines). */
export function changedLines(before: string, after: string): string[] {
  const a = before.split("\n");
  const b = after.split("\n");
  expect(b.length, "the file keeps its number of lines").toBe(a.length);
  return b.filter((line, i) => line !== a[i]).map((line) => line.trim());
}

interface Item { id: string; origin: string; active: boolean }
/** Every content item as "id origin", with "*" on the ones the next build uses. */
export async function contentItems(page: Page): Promise<string[]> {
  const list = await invokeIn<Item[]>(page, "content:list");
  return list.map((i) => `${i.id} ${i.origin}${i.active ? " *" : ""}`).sort();
}

/** Errors the page logs from now on, including uncaught ones and refusals by the CSP. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}

/** A button or one choice of a segmented control, by its visible words. */
export const choice = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).or(page.getByRole("radio", { name, exact: true })).first();

/**
 * Waits until the open editor has nothing unsaved. Do this after every save: the file is on disk before the page
 * knows it, and a window closed in between is held by the close guard. (Save is also disabled while saving.)
 */
export const expectSaved = (page: Page): Promise<void> => expect(page.locator(".editor-dirty")).toHaveCount(0);
