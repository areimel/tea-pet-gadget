/** Fields bound to one key path of a document. No limits here: the build's checker owns them. */
import { COLOR_INPUT_EMPTY } from "../theme/color";
import { useId, useState } from "react";
import { Dropdown, type Option } from "../components/common/Dropdown";
import { Field, FieldError } from "../components/common/Field";
import { Hint } from "../components/common/Hint";
import { Stepper } from "../components/common/Stepper";
import { Switch } from "../components/common/Switch";
import { TextField } from "../components/common/TextField";
import { formatKeyPath, type KeyPath } from "../../shared/yaml";
import { cn } from "../utils/cn";
import { useFieldError } from "./fieldRegistry";
import type { ContentDocApi } from "./useContentDoc";
import { inputText, switchValue, typedNumber, valueIn, writeValue } from "../../shared/edits/values";
import { shownNumber, type Draft } from "./values";

export interface BoundProps {
  doc: ContentDocApi;
  path: KeyPath;
  label: string;
  /** Keeps the label for assistive tech only (text, number and colour fields: for rows and tables). */
  hideLabel?: boolean;
  hint?: string;
  /** The key may be left out: emptying the field removes it. */
  optional?: boolean;
  disabled?: boolean;
}

/** The value, its message and a writer, for fields and custom controls alike. */
export function useBoundValue(doc: ContentDocApi, path: KeyPath, optional?: boolean) {
  const error = useFieldError(path);
  return {
    value: valueIn(doc.value, path),
    error,
    write: (next: unknown) => doc.edit((text) => writeValue(text, path, next, optional), formatKeyPath(path)),
  };
}

const BOUND = "grid min-w-0 content-start gap-1 [&_.field-error]:whitespace-pre-line";
const Note = ({ text }: { text?: string }) => (text ? <Hint tone="onGround">{text}</Hint> : null);

export function YamlTextField(p: BoundProps & { placeholder?: string }) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  return (
    <div className={BOUND}>
      <TextField label={p.label} hideLabel={p.hideLabel} value={inputText(value)} onChange={write} error={error}
        disabled={p.disabled} placeholder={p.placeholder} />
      <Note text={p.hint} />
    </div>
  );
}

/** With `step`, the field has minus and plus buttons (no minimum or maximum). */
export function YamlNumberField(p: BoundProps & { step?: number }) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const [draft, setDraft] = useState<Draft | null>(null);
  const type = (typed: string) => {
    const stored = typedNumber(typed);
    if (write(stored)) setDraft({ typed, stored: p.optional && stored === "" ? undefined : stored });
  };
  const shown = shownNumber(draft, value);
  return (
    // The stepper's label is always drawn, so hiding it is done from here.
    <div className={cn(BOUND, p.step !== undefined && p.hideLabel && "[&_label]:sr-only")} onBlur={() => setDraft(null)}>
      {p.step === undefined ? (
        <TextField label={p.label} hideLabel={p.hideLabel} inputMode="decimal" value={shown} error={error}
          disabled={p.disabled} onChange={type} />
      ) : (
        <Stepper label={p.label} value={shown} error={error} disabled={p.disabled} onChange={type} step={p.step}
          decreaseLabel={`${p.step} less`} increaseLabel={`${p.step} more`} />
      )}
      <Note text={p.hint} />
    </div>
  );
}

/** With `optional`, off removes the key. */
export function YamlSwitch(p: BoundProps) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const errorId = useId();
  return (
    <div className={BOUND}>
      <Field label={p.label} hint={p.hint}>
        <Switch label={p.label} checked={value === true} disabled={p.disabled}
          onChange={(on) => write(switchValue(on, p.optional))} />
      </Field>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

/** `options` come from the caller (the contract, or the document itself). */
export function YamlDropdown<T extends string | number>(p: BoundProps & { options: Option<T>[] }) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const errorId = useId();
  const chosen = p.options.find((o) => o.value === value);
  const none: Option<string> = { value: "", label: "Not set" };
  const options: Option<T | string>[] = p.optional ? [none, ...p.options] : p.options;
  return (
    <div className={BOUND}>
      <Field label={p.label} hint={p.hint}>
        <Dropdown<T | string> label={p.label} options={options} selected={chosen?.value ?? ""} disabled={p.disabled}
          buttonText={chosen?.label ?? (inputText(value) || "Choose")} onSelect={write} />
      </Field>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

/** A colour as text plus the system's colour picker, written "#rrggbb". */
export function YamlColorField(p: BoundProps) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const errorId = useId();
  const text = inputText(value);
  return (
    <div className={BOUND}>
      {/* The message is below the row, so the swatch stays level with the box. */}
      <div className="flex items-end gap-2">
        <TextField className="flex-1" label={p.label} hideLabel={p.hideLabel} value={text} onChange={write}
          invalid={!!error} aria-describedby={error ? errorId : undefined} disabled={p.disabled} />
        <input type="color" aria-label={`${p.label}: pick a colour`} disabled={p.disabled}
          className="size-control-md shrink-0 cursor-pointer border-2 border-bark bg-paper p-0.5 disabled:cursor-default disabled:opacity-55"
          value={/^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : COLOR_INPUT_EMPTY} onChange={(e) => write(e.target.value)} />
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
      <Note text={p.hint} />
    </div>
  );
}
