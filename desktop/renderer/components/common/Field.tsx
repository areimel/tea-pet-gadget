import type { ReactNode } from "react";
import { Label } from "../ui/label";

// The field-* class names are hooks: section styles arrange fields through them.

/** A label, a control and an optional hint. Pass `htmlFor` when the control has an id. */
export function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="field grid gap-1">
      <Label className="field-label" htmlFor={htmlFor}>{label}</Label>
      <div className="field-control flex min-w-0 items-center gap-3">{children}</div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

/** The label of a text control. `hidden` keeps it for assistive tech only. */
export function FieldLabel({ htmlFor, hidden, children }: { htmlFor: string; hidden?: boolean; children: ReactNode }) {
  return <Label htmlFor={htmlFor} className={hidden ? "visually-hidden" : "text-field-label"}>{children}</Label>;
}

/** What is wrong with a control, in words. Link it from the control with `aria-describedby={id}`. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return <p className="field-error" id={id}>{children}</p>;
}
