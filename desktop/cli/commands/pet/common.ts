import type { ContentId } from "../../../shared/ipc/content";
import type { ArgSpec, CommandContext } from "../../command";
import { readContract } from "../../../electron/features/engine/source";
import { readAnimations } from "../../../shared/edits/pets";
import { readValue, resolveItem, slugOfItem } from "../editing";

export const PET: ArgSpec = { name: "pet", description: "The pet's name, as 'pet list' shows it", required: true };

/** The pet named on the command line (its full id, its bare name) and its document as data. */
export async function openPet(ctx: CommandContext): Promise<{ id: ContentId; pet: string; value: unknown }> {
  const item = await resolveItem(ctx, "pet", ctx.args.required("pet"));
  return { id: item.id, pet: slugOfItem(item), value: await readValue(ctx, item.id) };
}

export const animationNames = (value: unknown): string[] => readAnimations(value).map((a) => a.name);

/** The firmware's list of pet states and movements. */
export async function contract() {
  const { sourceDir } = await import("../../../electron/features/engine/workspace");
  return readContract(sourceDir());
}
