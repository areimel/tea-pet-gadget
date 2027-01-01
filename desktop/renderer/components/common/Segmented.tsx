import type { KeyboardEvent } from "react";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

export interface SegmentOption<T> {
  value: T;
  label: string;
}

interface Props<T> {
  options: SegmentOption<T>[];
  value: T;
  label: string;
  onChange: (v: T) => void;
}

/** Arrows choose within the group, so they must not also reach window-level shortcuts. */
function keepArrows(e: KeyboardEvent) {
  if (e.key.startsWith("Arrow") && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
}

/** A short set of choices side by side, exactly one chosen. Radio values are the options' positions. */
export function Segmented<T>({ options, value, label, onChange }: Props<T>) {
  const current = options.findIndex((o) => o.value === value);
  return (
    <RadioGroup className="segmented" aria-label={label} value={current < 0 ? "" : String(current)}
      onValueChange={(i) => onChange(options[Number(i)].value)} onKeyDown={keepArrows}>
      {options.map((o, i) => <RadioGroupItem key={i} value={String(i)}>{o.label}</RadioGroupItem>)}
    </RadioGroup>
  );
}
