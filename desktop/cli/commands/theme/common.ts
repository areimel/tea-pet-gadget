import { screenIds, screenName } from "../../../shared/edits/themes";
import type { ContentId } from "../../../shared/ipc/content";
import { readContract } from "../../../electron/features/engine/source";
import type { ArgSpec, CommandContext } from "../../command";
import { pick, readValue, resolveItem, slugOfItem } from "../editing";

export const THEME: ArgSpec = { name: "theme", description: "The theme's name, as 'theme list' shows it", required: true };
export const SCREEN: ArgSpec = { name: "screen", description: "The screen, such as menu", required: true };

/** The theme named on the command line (its full id, its bare name) and its document as data. */
export async function openTheme(ctx: CommandContext): Promise<{ id: ContentId; theme: string; value: unknown }> {
  const item = await resolveItem(ctx, "theme", ctx.args.required("theme"));
  return { id: item.id, theme: slugOfItem(item), value: await readValue(ctx, item.id) };
}

/** A screen by its id or the name the app shows. */
export function screenOf(value: unknown, typed: string): string {
  const ids = screenIds(value);
  return ids.find((id) => screenName(id).toLowerCase() === typed.toLowerCase()) ?? pick(typed, ids, "screen");
}

export async function contract() {
  const { sourceDir } = await import("../../../electron/features/engine/workspace");
  return readContract(sourceDir());
}
