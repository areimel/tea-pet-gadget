import { useId, type ReactNode } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "./Card";

export interface SectionCardProps {
  /** The card's heading, which also names the section. */
  title: string;
  /** The heading element: 2 (default) under a PageHeader, 3 or 4 inside another titled part. */
  level?: 2 | 3 | 4;
  /** A badge or an action at the right of the title. */
  aside?: ReactNode;
  /** The bottom row: the card's actions and a short note beside them. */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * A titled card, rendered as a `section` named by its heading. Its border and green step are drawn outside
 * the box, so keep 3px around it and 9px below.
 */
export function SectionCard({ title, level = 2, aside, footer, children }: SectionCardProps) {
  const id = useId();
  return (
    <Card as="section" aria-labelledby={id}>
      <CardHeader start={<CardTitle id={id} level={level}>{title}</CardTitle>} end={aside} />
      <CardContent>{children}</CardContent>
      {footer && <CardFooter>{footer}</CardFooter>}
    </Card>
  );
}
