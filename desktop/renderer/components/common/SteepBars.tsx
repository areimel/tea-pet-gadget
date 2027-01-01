import { cn } from "../../utils/cn";
import { Icon } from "./Icon";
import { barBlocks } from "./steepBarsModel";

export interface SteepBar {
  /** The time as written under the bar, such as "0:30", or what the file holds when that is not a time. */
  label: string;
  /** Sets the bar's height. Null draws the smallest bar. */
  seconds: number | null;
  /** This steep has a problem: the bar turns red and gets a warning sign. Say what is wrong in text elsewhere. */
  error?: boolean;
}

export interface SteepBarsProps {
  steeps: SteepBar[];
  /** The index of the chosen steep. */
  selected: number;
  onSelect(index: number): void;
}

/** One button per steep, its bar as tall as the steep is long. Scrolls sideways when there are very many. */
export function SteepBars({ steeps, selected, onSelect }: SteepBarsProps) {
  const blocks = barBlocks(steeps.map((s) => s.seconds));
  return (
    <div role="group" aria-label="Steep times" className="flex min-w-0 items-end gap-1.5 overflow-x-auto p-1">
      {steeps.map((steep, i) => {
        const on = i === selected;
        const text = steep.label || "–";
        return (
          <button key={i} type="button" aria-pressed={on} title={text}
            aria-label={`Steep ${i + 1}, ${steep.label || "no time"}${steep.error ? ", has a problem" : ""}`}
            className="press flex h-28 min-w-9 flex-1 basis-0 flex-col items-stretch justify-end gap-1 focus-visible:-outline-offset-3"
            onClick={() => onSelect(i)}>
            {steep.error && <span className="flex justify-center text-danger"><Icon name="warning" size={12} /></span>}
            <span className="flex flex-col gap-0.5" aria-hidden="true">
              {Array.from({ length: blocks[i]! }, (_, b) => (
                <span key={b} className={cn("block h-1.5", steep.error ? "bg-danger" : on ? "bg-bar-on" : "bg-bar")} />
              ))}
            </span>
            <span className={cn("truncate py-0.5 font-display text-xl leading-none", on && "bg-bark text-cream", !on && steep.error && "text-danger")}>
              {text}
            </span>
          </button>
        );
      })}
    </div>
  );
}
