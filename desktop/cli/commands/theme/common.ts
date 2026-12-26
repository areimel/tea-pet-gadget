import { screenIds, screenName } from "../../../shared/edits/themes";
import type { ArgSpec } from "../../command";
import { pick } from "../editing";

export const THEME: ArgSpec = { name: "theme", description: "The theme's name, as 'theme list' shows it", required: true };
export const SCREEN: ArgSpec = { name: "screen", description: "The screen, such as menu", required: true };

/** A screen by its id or the name the app shows. */
export function screenOf(value: unknown, typed: string): string {
  const ids = screenIds(value);
  return ids.find((id) => screenName(id).toLowerCase() === typed.toLowerCase()) ?? pick(typed, ids, "screen");
}
