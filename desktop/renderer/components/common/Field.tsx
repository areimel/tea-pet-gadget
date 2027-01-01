import type { ReactNode } from "react";
import { cn } from "../../utils/cn";
import { Label } from "../ui/label";

// The field-* class names are hooks: the Settings rows and the end-to-end tests select them.

/** A label, a control and an optional hint. Pass `htmlFor` when the control has an id. */
export function Field({ label, hint, htmlFor, stacked, children }: {
  label: string; hint?: string; htmlFor?: string; children: ReactNode;
  /** A wide control: it stays under the words where rows would put it at the right. */
  stacked?: boolean;
}) {
  return (
    <div className={cn("field grid gap-1", stacked && "field-stacked")}>
      <Label className="field-label" htmlFor={htmlFor}>{label}</Label>
      <div className="field-control flex min-w-0 items-center gap-3">{children}</div>
      {hint && <p className="field-hint max-w-[75ch] text-sm font-semibold text-muted-strong">{hint}</p>}
    </div>
  );
}

/** The label of a text control. `hidden` keeps it for assistive tech only. */
export function FieldLabel({ htmlFor, hidden, children }: { htmlFor: string; hidden?: boolean; children: ReactNode }) {
  return <Label htmlFor={htmlFor} className={hidden ? "visually-hidden" : undefined}>{children}</Label>;
}

/** What is wrong with a control, in words. Link it from the control with `aria-describedby={id}`. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return <p className="field-error text-sm font-bold text-danger" id={id}>{children}</p>;
}
