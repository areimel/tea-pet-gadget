// A pet's animations and reactions as plain data, shared by `pet show` and the list commands.
import { readAnimations, readReaction } from "../../../shared/edits/pets";
import { contract } from "../../doc";

export const animationList = (value: unknown) => readAnimations(value).map(({ name, frames, fps, loop }) => ({ name, frames, fps: fps ?? null, loop }));

/** Every state the firmware has; "" means the pet shows the same as while waiting. */
export async function reactionList(value: unknown) {
  return (await contract()).petStates.map((state) => {
    const { animation, motion } = readReaction(value, state);
    return { state, animation, motion: motion || "none" };
  });
}
