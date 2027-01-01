import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface Props {
  start: ReactNode;
  end: ReactNode;
  startWidth?: string;
  label?: string;
  className?: string;
  /** Id of the start column, for a toggle's aria-controls. */
  startId?: string;
  /** Element of the start column: "aside" for a sidebar. */
  startAs?: "div" | "aside";
  startLabel?: string;
}

/** A fixed start column and a flexible end column, each scrolling on its own. A change of startWidth animates. */
export function SplitPane({ start, end, startWidth = "280px", label, className, startId, startAs: Start = "div", startLabel }: Props) {
  return (
    <div
      className={cn("grid h-full min-h-0 transition-[grid-template-columns] duration-200", className)}
      role="group"
      aria-label={label}
      style={{ gridTemplateColumns: `${startWidth} minmax(0, 1fr)` }}
    >
      <Start className="min-h-0 min-w-0 overflow-auto border-r-3 border-bark" id={startId} aria-label={startLabel}>{start}</Start>
      <div className="min-h-0 min-w-0 overflow-auto">{end}</div>
    </div>
  );
}
