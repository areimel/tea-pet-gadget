import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface Props {
  label: string;
  children?: ReactNode;
  /** Pushed to the right edge. */
  end?: ReactNode;
  className?: string;
  /** "page": the bar at the top of a screen, with the screen's side padding. */
  inset?: "page";
}

/** A row of controls. `end` is pushed to the right edge. */
export function Toolbar({ label, children, end, className, inset }: Props) {
  return (
    <div
      className={cn("flex min-h-12 flex-wrap items-center gap-2 border-b-2 border-sand px-3 py-2", inset === "page" && "gap-x-3 px-6 py-3", className)}
      role="toolbar" aria-label={label}
    >
      {children}
      {end && <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">{end}</div>}
    </div>
  );
}
