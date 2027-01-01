import { cn } from "../../utils/cn";
import { stateLabel } from "./reactionLabels";

interface Props { states: readonly string[]; value: string; onChange(state: string): void }

/** Which reaction the preview plays, one tile per state. */
export function ReactionTiles({ states, value, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Reaction to play">
      {states.map((state) => (
        <button key={state} type="button" aria-pressed={state === value} onClick={() => onChange(state)}
          className={cn("press min-h-[52px] border-0 px-2.5 py-1 text-left text-md font-extrabold",
            state === value ? "bg-amber-selected inset-ring-3 inset-ring-bark" : "bg-transparent inset-ring-2 inset-ring-sand hover:bg-tile-hover")}>
          {stateLabel(state)}
        </button>
      ))}
    </div>
  );
}
