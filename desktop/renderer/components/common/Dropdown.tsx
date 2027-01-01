import { useRef, useState } from "react";
import { useDismiss } from "../../hooks/useDismiss";
import { cn } from "../../utils/cn";
import { Select, SelectContent, SelectItem, SelectTrigger, selectItemClass, selectPanelClass, selectTriggerClass } from "../ui/select";
import { Icon, type IconName } from "./Icon";

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

interface Props<T extends string | number> {
  icon?: IconName;
  className?: string;
  label: string;
  options: Option<T>[];
  selected: T;
  /** Greys the button out. An empty option list does the same. */
  disabled?: boolean;
  buttonText?: string;
  onSelect: (v: T) => void;
  /** Which side the menu opens on. Default "below". */
  placement?: "below" | "above";
  /** Start open without taking focus (the styleguide). An outside click or Escape still closes it. */
  defaultOpen?: boolean;
}

export function Dropdown<T extends string | number>(p: Props<T>) {
  // The pre-opened list is a plain picture: a real Radix list takes focus and blocks the rest of the page.
  const [preview, setPreview] = useState(p.defaultOpen ?? false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unavailable = p.disabled || p.options.length === 0;
  const shown = open && !unavailable;
  // Escape belongs to useDismiss; Radix handles outside clicks of its own list.
  useDismiss(ref, () => setOpen(false), { enabled: shown, outside: false });
  useDismiss(ref, () => setPreview(false), { enabled: preview });

  // Radix refuses "" as an item value, so its items are known by their index.
  const index = p.options.findIndex((o) => o.value === p.selected);
  const trigger = {
    title: p.label,
    "aria-label": p.label,
    disabled: unavailable,
    className: cn(!p.buttonText && "w-control-md justify-center px-0"),
  };
  const content = (
    <>
      {p.icon && <Icon name={p.icon} size={12} />}
      {p.buttonText && <span className="dropdown-text whitespace-nowrap">{p.buttonText}</span>}
      {p.buttonText && <Icon name="chevronDown" size={12} />}
    </>
  );
  const side = p.placement === "above" ? "top" : "bottom";

  return (
    <div className={cn("relative inline-block", p.className)} ref={ref}>
      {preview && !unavailable ? (
        <>
          <button type="button" {...trigger} className={cn(selectTriggerClass, trigger.className)}
            role="combobox" aria-expanded onClick={() => setPreview(false)}>{content}</button>
          <ul className={cn(selectPanelClass, "absolute left-0 z-20 m-0 min-w-[max(100%,160px)] list-none", side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]")}
            role="listbox" aria-label={p.label}>
            {p.options.map((o) => (
              <li key={String(o.value)} role="option" aria-selected={o.value === p.selected} className={selectItemClass}
                data-state={o.value === p.selected ? "checked" : "unchecked"}
                onClick={() => { p.onSelect(o.value); setPreview(false); }}>{o.label}</li>
            ))}
          </ul>
        </>
      ) : (
        <Select open={shown} onOpenChange={setOpen} value={index < 0 ? "" : String(index)}
          onValueChange={(key) => { const o = p.options[Number(key)]; if (o) p.onSelect(o.value); }}>
          <SelectTrigger {...trigger}>{content}</SelectTrigger>
          <SelectContent side={side} align="start" aria-label={p.label} onEscapeKeyDown={(e) => e.preventDefault()}>
            {p.options.map((o, i) => <SelectItem key={String(o.value)} value={String(i)}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
