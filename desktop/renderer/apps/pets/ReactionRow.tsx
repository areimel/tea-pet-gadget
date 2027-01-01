import { useId } from "react";
import { Dropdown } from "../../components/common/Dropdown";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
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

/** The word over a dropdown. The dropdown's own name says more, so this one is for the eyes. */
const Caption = ({ text }: { text: string }) => <span className="text-xs font-extrabold" aria-hidden="true">{text}</span>;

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
    <li className="flex flex-wrap items-start gap-3 border-b-2 border-sand py-3 last:border-b-0">
      <div className="min-w-0 flex-[1_1_180px]">
        <h3 className="text-lg">{label}</h3>
        <Hint>{stateDetail(state)}</Hint>
        {errors && <div className="whitespace-pre-line"><FieldError id={id}>{errors}</FieldError></div>}
      </div>
      <div className="flex flex-col items-start gap-1">
        <Caption text="Animation" />
        <Dropdown label={`Animation: ${label}`} selected={animation} buttonText={animation || unset}
          options={[{ value: "", label: unset }, ...animations.map((a) => ({ value: a, label: a }))]}
          onSelect={(next) => doc.edit((t) => setReactionAnimation(t, state, next, order))} />
      </div>
      <div className="flex flex-col items-start gap-1">
        <Caption text="Movement" />
        <Dropdown label={`Movement: ${label}`} selected={motion || "none"} disabled={!animation}
          buttonText={motionLabel(motion || "none")}
          options={motions.map((m) => ({ value: m, label: motionLabel(m) }))}
          onSelect={(next) => doc.edit((t) => setReactionMotion(t, state, next))} />
      </div>
    </li>
  );
}
