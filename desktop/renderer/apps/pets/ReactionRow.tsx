import { useId } from "react";
import { Dropdown } from "../../components/common/Dropdown";
import { FieldError } from "../../components/common/Field";
import { useFieldError, type ContentDocApi } from "../../content";
import { setReactionAnimation, setReactionMotion } from "../../../shared/edits/petsEdits";
import { readReaction } from "../../../shared/edits/pets";
import { motionLabel, stateDetail, stateLabel } from "./reactionLabels";

interface Props {
  doc: ContentDocApi;
  state: string;
  animations: readonly string[];
  motions: readonly string[];
  /** The contract's states, so a new entry lands in their order. */
  order: readonly string[];
}

/** One pet state: which animation shows it and how the pet moves. */
export function ReactionRow({ doc, state, animations, motions, order }: Props) {
  const id = useId();
  const entryError = useFieldError(["states", state]);
  const animationError = useFieldError(["states", state, "animation"]);
  const motionError = useFieldError(["states", state, "motion"]);
  const { animation, motion } = readReaction(doc.value, state);
  const label = stateLabel(state);
  const unset = state === "idle" ? "The \"idle\" animation" : "Same as waiting";
  const errors = [entryError, animationError, motionError].filter(Boolean).join("\n");
  return (
    <tr>
      <th scope="row">
        <span>{label}</span>
        <span className="hint">{stateDetail(state)}</span>
        {errors && <FieldError id={id}>{errors}</FieldError>}
      </th>
      <td>
        <Dropdown label={`Animation: ${label}`} selected={animation} buttonText={animation || unset}
          options={[{ value: "", label: unset }, ...animations.map((a) => ({ value: a, label: a }))]}
          onSelect={(next) => doc.edit((t) => setReactionAnimation(t, state, next, order))} />
      </td>
      <td>
        <Dropdown label={`Movement: ${label}`} selected={motion || "none"} disabled={!animation}
          buttonText={motionLabel(motion || "none")}
          options={motions.map((m) => ({ value: m, label: motionLabel(m) }))}
          onSelect={(next) => doc.edit((t) => setReactionMotion(t, state, next))} />
      </td>
    </tr>
  );
}
