import type { InputHTMLAttributes } from "react";
import { cn } from "../../utils/cn";
import { Icon } from "./Icon";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "checked"> {
  checked: boolean;
  label: string;
  onChange(checked: boolean): void;
  /** Show only the box; the label stays as the accessible name. */
  hideLabel?: boolean;
}

/** A native checkbox drawn as a hard-edged pixel box, with its label beside it. */
export function Checkbox({ checked, label, onChange, hideLabel, className, ...rest }: Props) {
  return (
    <label className={cn("checkbox relative inline-flex min-h-6 cursor-pointer items-center gap-2 has-disabled:cursor-default", className)}>
      {/* The input is unseen over the box: keyboard, focus and screen readers use the native control. */}
      <input {...rest} type="checkbox" className="peer absolute inset-y-0 left-0 m-0 w-5 cursor-pointer opacity-0 disabled:cursor-default"
        checked={checked} aria-label={hideLabel ? label : undefined} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center bg-paper text-ink shadow-[inset_0_0_0_2px_var(--color-bark)]
        peer-checked:bg-amber peer-checked:[&>svg]:block peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3
        peer-focus-visible:outline-focus peer-focus-visible:outline-solid peer-disabled:opacity-55 [&>svg]:hidden">
        <Icon name="check" size={12} />
      </span>
      {!hideLabel && <span className="text-md font-semibold peer-disabled:opacity-55">{label}</span>}
    </label>
  );
}
