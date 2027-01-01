import { createElement, type ReactNode } from "react";
import { cn } from "../../utils/cn";

interface Props {
  title: string;
  /** Heading level, 2 to 4. */
  level?: 2 | 3 | 4;
  /** Content on the right of the row (a link, a button). */
  end?: ReactNode;
  /** Id of the heading, for `aria-labelledby`. */
  id?: string;
  /** On the row, not the heading: spacing, or `form-wide` in a form grid. */
  className?: string;
}

const SIZES = { 2: "text-3xl", 3: "text-2xl", 4: "text-lg" };

/** A section heading in the display face, with optional content on the right. */
export function SectionHead({ title, level = 2, end, id, className }: Props) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      {createElement(`h${level}`, { className: cn("m-0 min-w-0 font-display", SIZES[level]), id }, title)}
      {end}
    </div>
  );
}
