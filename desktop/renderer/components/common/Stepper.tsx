import { useId } from "react";
import { FieldError, FieldLabel } from "./Field";
import { Icon, type IconName } from "./Icon";
import { stepText, type StepOptions } from "./stepperModel";

export interface StepperProps extends StepOptions {
  /** Shown above, and the accessible name of the group and of the box. */
  label: string;
  /** The text in the box, exactly as typed. */
  value: string;
  /** Called with the typed text, or with the stepped value after minus or plus. */
  onChange(text: string): void;
  /** How much minus and plus change the number. */
  step: number;
  /** A unit shown after the box, such as "°C". Not part of `value`. */
  suffix?: string;
  /** The buttons' accessible names, such as "5 seconds less". */
  decreaseLabel: string;
  increaseLabel: string;
  error?: string;
  disabled?: boolean;
}

/**
 * Minus, a typeable value, plus. It holds no minimum or maximum: show the checker's message in `error`.
 * Minus and plus are disabled while the text is not a number. For a value that is not plain digits (m:ss),
 * pass `parse` (text to number) and `format` (number to text) together.
 */
export function Stepper({ label, value, onChange, step, parse, format, suffix, decreaseLabel, increaseLabel, error, disabled }: StepperProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const button = (delta: number, name: string, icon: IconName) => {
    const next = stepText(value, delta, { parse, format });
    return (
      <button type="button" className="press grid size-10 shrink-0 place-items-center" aria-label={name}
        disabled={disabled || next === null} onClick={() => next !== null && onChange(next)}>
        <Icon name={icon} size={12} />
      </button>
    );
  };
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col items-start gap-1">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center bg-sand">
        {button(-step, decreaseLabel, "minus")}
        <input id={id} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={value} disabled={disabled}
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
          className="field-sizing-content h-10 max-w-32 min-w-13 border-0 bg-transparent p-0 text-center font-display text-2xl text-bark disabled:opacity-55 aria-invalid:text-danger" />
        {suffix && <span className="pr-1 font-display text-2xl" aria-hidden="true">{suffix}</span>}
        {button(step, increaseLabel, "plus")}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
