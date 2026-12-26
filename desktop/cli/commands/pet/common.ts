import type { ArgSpec } from "../../command";
import { readAnimations } from "../../../shared/edits/pets";

export const PET: ArgSpec = { name: "pet", description: "The pet's name, as 'pet list' shows it", required: true };

export const animationNames = (value: unknown): string[] => readAnimations(value).map((a) => a.name);
