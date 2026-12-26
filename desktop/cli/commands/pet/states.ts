// The Reactions tab: which animation shows each state, and how the pet moves.
import { readReaction } from "../../../shared/edits/pets";
import { setReactionAnimation, setReactionMotion } from "../../../shared/edits/petsEdits";
import { type Command, defineCommand } from "../../command";
import { contract, editDoc, editText, NO_CHECK_FLAG } from "../../doc";
import { failed, usageError } from "../../errors";
import { openItem, pick } from "../editing";
import { animationNames, PET } from "./common";
import { reactionList } from "./lists";

const list = defineCommand({
  name: "pet state list",
  summary: "Show what a pet does in each state.",
  args: [PET],
  examples: ["tea-pet pet state list sprout"],
  changes: "nothing",
  run: async (ctx) => reactionList((await openItem(ctx, "pet")).value),
});

const set = defineCommand({
  name: "pet state set",
  summary: "Choose a pet's animation and movement for one state.",
  details: "--animation \"\" removes the reaction, so the pet does the same as while waiting. 'pet state list' shows the states.",
  args: [PET, { name: "state", description: "The state, such as brewing", required: true }],
  flags: [
    { name: "animation", type: "string", description: "One of the pet's animations, or \"\" for the same as waiting" },
    { name: "motion", type: "string", description: "A movement the firmware has ('content contract' lists them)" },
    NO_CHECK_FLAG,
  ],
  examples: ["tea-pet pet state set my_pet brewing --animation watch", "tea-pet pet state set my_pet tea_ready --motion hop"],
  changes: "content",
  run: async (ctx) => {
    const animation = ctx.flags.string("animation");
    const motion = ctx.flags.string("motion");
    if (animation === undefined && motion === undefined) throw usageError("Say what to change: --animation or --motion.");
    const { id, slug: pet, value } = await openItem(ctx, "pet");
    const { petStates, petMotions } = await contract();
    const state = pick(ctx.args.required("state"), petStates, "state");
    const next = animation ? pick(animation, animationNames(value), "animation") : animation;
    const move = motion ? pick(motion, petMotions, "movement") : motion;
    // As in the app, a state with no animation of its own has no movement to choose.
    if (move && move !== "none" && !(next ?? readReaction(value, state).animation)) {
      throw failed(`Give ${state} an animation first, with --animation.`);
    }
    const result = await editDoc(ctx, id, (text) => {
      let out = next === undefined ? text : setReactionAnimation(text, state, next, petStates);
      if (move !== undefined && next !== "") out = setReactionMotion(out, state, move);
      return out;
    });
    return { ...result, pet, state };
  },
  text: (data) => editText(`Saved the reaction for ${data.state}.`, data),
});

export const stateCommands: readonly Command[] = [list, set];
