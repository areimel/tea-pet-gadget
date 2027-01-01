import { useId, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "../../utils/cn";
import { Textarea } from "../ui/textarea";
import { FieldError, FieldLabel } from "./Field";
import { joinIds } from "./fieldModel";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> & {
  label: string; hideLabel?: boolean; value: string; onChange(v: string): void; mono?: boolean;
  /** Takes the full height of its parent and stops being resizable. */
  fill?: boolean;
  /** Draws the error border and sets `aria-invalid`. */
  invalid?: boolean;
  /** What is wrong, in words: shown under the field, linked with `aria-describedby`, and marks it invalid. */
  error?: string;
  /** The inner `<textarea>`, for focusing it. */
  ref?: Ref<HTMLTextAreaElement>;
};

/** A multi-line input with its label. `mono` is for the Editor only. */
export function TextArea({ label, hideLabel, value, onChange, mono, fill, invalid, error, className, id, ...rest }: Props) {
  const auto = useId();
  const areaId = id ?? auto;
  const errorId = `${areaId}-error`;
  return (
    <div className={cn("text-field text-area-wrap flex min-h-0 min-w-0 flex-1 flex-col gap-1", fill && "is-fill h-full")}>
      <FieldLabel htmlFor={areaId} hidden={hideLabel}>{label}</FieldLabel>
      <Textarea {...rest} id={areaId} aria-invalid={invalid || error ? true : undefined}
        aria-describedby={joinIds(rest["aria-describedby"], error && errorId)}
        className={cn("text-area flex-1",
          mono && "is-mono font-mono text-sm leading-[1.6] [font-variant-numeric:normal] [tab-size:2]",
          fill && "is-fill h-full min-h-0 resize-none", className)}
        value={value} onChange={(e) => onChange(e.target.value)} />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
