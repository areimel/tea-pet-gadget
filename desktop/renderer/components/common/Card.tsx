import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils/cn";
import * as Ui from "../ui/card";

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** The element to render. Default "article". */
  as?: "article" | "section" | "div" | "li";
  /** Dimmed text (missing or archived); the border stays clear. */
  muted?: boolean;
  /** Amber inset frame: the chosen or deep-linked card. */
  selected?: boolean;
}

/**
 * A cream box for one group of things. Compose with CardHeader, CardContent and CardFooter. Its border and
 * green step are drawn outside the box, so keep 3px around it and 9px below. Give it an `aria-label` when it is
 * a landmark.
 */
export function Card({ as = "article", muted, selected, className, ...rest }: CardProps) {
  const Tag: ElementType = as;
  return (
    <Ui.Card asChild className={cn(muted && "text-muted", selected && "inset-ring-3 inset-ring-amber-edge", className)}>
      <Tag {...rest} />
    </Ui.Card>
  );
}

interface HeaderProps extends HTMLAttributes<HTMLDivElement> {
  /** Left of the row, before any children: usually a CardTitle. */
  start?: ReactNode;
  /** Right of the row: a badge or an action. */
  end?: ReactNode;
}

/** The top row: the title on the left, `end` on the right. */
export function CardHeader({ start, end, children, ...rest }: HeaderProps) {
  return (
    <Ui.CardHeader {...rest}>
      <div className="flex min-w-0 items-center gap-2">{start}{children}</div>
      {end !== undefined && <div className="flex flex-none items-center gap-2">{end}</div>}
    </Ui.CardHeader>
  );
}

/** The card's heading. `level` is the heading element, 2 by default. */
export function CardTitle({ level = 2, children, ...rest }: HTMLAttributes<HTMLHeadingElement> & { level?: 2 | 3 | 4 }) {
  const Heading: ElementType = `h${level}`;
  return <Ui.CardTitle asChild {...rest}><Heading>{children}</Heading></Ui.CardTitle>;
}

export const CardContent = Ui.CardContent;
/** The older name of CardContent. */
export const CardBody = Ui.CardContent;
/** The bottom row: the card's actions and a short note beside them. */
export const CardFooter = Ui.CardFooter;
