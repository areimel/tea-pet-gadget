/** Fields bound to one key path of a document. No limits here: the build's checker owns them. */
import { useId, useState } from "react";
import { Dropdown, type Option } from "../components/common/Dropdown";
import { Field, FieldError } from "../components/common/Field";
import { Switch } from "../components/common/Switch";
import { TextField } from "../components/common/TextField";
import { formatKeyPath, type KeyPath } from "../../shared/yaml";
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

const Hint = ({ text }: { text?: string }) => (text ? <p className="field-hint">{text}</p> : null);

export function YamlTextField(p: BoundProps & { placeholder?: string }) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  return (
    <div className="bound-field">
      <TextField label={p.label} hideLabel={p.hideLabel} value={inputText(value)} onChange={write} error={error}
        disabled={p.disabled} placeholder={p.placeholder} />
      <Hint text={p.hint} />
    </div>
  );
}

export function YamlNumberField(p: BoundProps) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const [draft, setDraft] = useState<Draft | null>(null);
  return (
    <div className="bound-field">
      <TextField label={p.label} hideLabel={p.hideLabel} inputMode="decimal" value={shownNumber(draft, value)}
        error={error} disabled={p.disabled}
        onChange={(typed) => {
          const stored = typedNumber(typed);
          if (write(stored)) setDraft({ typed, stored: p.optional && stored === "" ? undefined : stored });
        }}
        onBlur={() => setDraft(null)} />
      <Hint text={p.hint} />
    </div>
  );
}

/** With `optional`, off removes the key. */
export function YamlSwitch(p: BoundProps) {
  const { value, error, write } = useBoundValue(p.doc, p.path, p.optional);
  const errorId = useId();
  return (
    <div className="bound-field">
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
    <div className="bound-field">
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
  const text = inputText(value);
  return (
    <div className="bound-field">
      <div className="color-field">
        <TextField label={p.label} hideLabel={p.hideLabel} value={text} onChange={write} error={error} disabled={p.disabled} />
        <input type="color" className="color-field-swatch" aria-label={`${p.label}: pick a colour`} disabled={p.disabled}
          value={/^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : "#000000"} onChange={(e) => write(e.target.value)} />
      </div>
      <Hint text={p.hint} />
    </div>
  );
}
